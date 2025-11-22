"""
Inventory API Endpoints
FastAPI routes for inventory management
"""
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func, and_, or_
from typing import List, Optional
from datetime import datetime, date, timedelta
import uuid

from app.db.session import get_db
from app.core.dependencies import get_current_user
from app.models.user import User
from app.models.inventory import InventoryItem, Vendor, WasteLog, Recipe
from app.schemas.inventory import (
    InventoryItemCreate, InventoryItemUpdate, InventoryItemResponse,
    VendorCreate, VendorUpdate, VendorResponse,
    WasteLogCreate, WasteLogResponse,
    RecipeCreate, RecipeUpdate, RecipeResponse,
    StockAdjustment, InventoryDashboardResponse, InventoryAlert
)

router = APIRouter()


# ============================================
# INVENTORY ITEMS ENDPOINTS
# ============================================

@router.post("/items", response_model=InventoryItemResponse, status_code=201)
async def create_inventory_item(
    item: InventoryItemCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Create a new inventory item"""
    # Verify restaurant ownership
    # TODO: Add ownership check
    
    new_item = InventoryItem(**item.model_dump())
    db.add(new_item)
    await db.commit()
    await db.refresh(new_item)
    return new_item


@router.get("/items/{restaurant_id}", response_model=List[InventoryItemResponse])
async def get_inventory_items(
    restaurant_id: uuid.UUID,
    category: Optional[str] = Query(None),
    location: Optional[str] = Query(None),
    low_stock_only: bool = Query(False),
    search: Optional[str] = Query(None),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Get all inventory items for a restaurant with filters"""
    query = select(InventoryItem).where(InventoryItem.restaurant_id == restaurant_id)
    
    # Apply filters
    if category:
        query = query.where(InventoryItem.category == category)
    
    if location:
        query = query.where(InventoryItem.location == location)
    
    if search:
        query = query.where(
            or_(
                InventoryItem.item_name.ilike(f"%{search}%"),
                InventoryItem.sku.ilike(f"%{search}%")
            )
        )
    
    result = await db.execute(query)
    items = result.scalars().all()
    
    # Filter low stock items if requested
    if low_stock_only:
        items = [item for item in items if item.is_low_stock]
    
    return items


@router.get("/items/detail/{item_id}", response_model=InventoryItemResponse)
async def get_inventory_item(
    item_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Get a single inventory item by ID"""
    result = await db.execute(
        select(InventoryItem).where(InventoryItem.id == item_id)
    )
    item = result.scalar_one_or_none()
    
    if not item:
        raise HTTPException(status_code=404, detail="Inventory item not found")
    
    return item


@router.put("/items/{item_id}", response_model=InventoryItemResponse)
async def update_inventory_item(
    item_id: uuid.UUID,
    item_update: InventoryItemUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Update an inventory item"""
    result = await db.execute(
        select(InventoryItem).where(InventoryItem.id == item_id)
    )
    item = result.scalar_one_or_none()
    
    if not item:
        raise HTTPException(status_code=404, detail="Inventory item not found")
    
    # Update fields
    update_data = item_update.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        setattr(item, field, value)
    
    await db.commit()
    await db.refresh(item)
    return item


@router.delete("/items/{item_id}", status_code=204)
async def delete_inventory_item(
    item_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Delete an inventory item"""
    result = await db.execute(
        select(InventoryItem).where(InventoryItem.id == item_id)
    )
    item = result.scalar_one_or_none()
    
    if not item:
        raise HTTPException(status_code=404, detail="Inventory item not found")
    
    await db.delete(item)
    await db.commit()
    return None


# ============================================
# STOCK ADJUSTMENT ENDPOINTS
# ============================================

@router.post("/items/{item_id}/adjust-stock", response_model=InventoryItemResponse)
async def adjust_stock(
    item_id: uuid.UUID,
    adjustment: StockAdjustment,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Adjust inventory stock (add, remove, or set)"""
    result = await db.execute(
        select(InventoryItem).where(InventoryItem.id == item_id)
    )
    item = result.scalar_one_or_none()
    
    if not item:
        raise HTTPException(status_code=404, detail="Inventory item not found")
    
    # Perform adjustment
    if adjustment.adjustment_type == "add":
        item.on_hand_quantity += adjustment.quantity
    elif adjustment.adjustment_type == "remove":
        if item.on_hand_quantity < adjustment.quantity:
            raise HTTPException(status_code=400, detail="Insufficient stock")
        item.on_hand_quantity -= adjustment.quantity
    elif adjustment.adjustment_type == "set":
        item.on_hand_quantity = adjustment.quantity
    
    await db.commit()
    await db.refresh(item)
    return item


# ============================================
# VENDOR ENDPOINTS
# ============================================

@router.post("/vendors", response_model=VendorResponse, status_code=201)
async def create_vendor(
    vendor: VendorCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Create a new vendor"""
    new_vendor = Vendor(**vendor.model_dump())
    db.add(new_vendor)
    await db.commit()
    await db.refresh(new_vendor)
    return new_vendor


@router.get("/vendors/{restaurant_id}", response_model=List[VendorResponse])
async def get_vendors(
    restaurant_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Get all vendors for a restaurant"""
    result = await db.execute(
        select(Vendor).where(Vendor.restaurant_id == restaurant_id)
    )
    vendors = result.scalars().all()
    return vendors


@router.get("/vendors/detail/{vendor_id}", response_model=VendorResponse)
async def get_vendor(
    vendor_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Get a single vendor by ID"""
    result = await db.execute(
        select(Vendor).where(Vendor.id == vendor_id)
    )
    vendor = result.scalar_one_or_none()
    
    if not vendor:
        raise HTTPException(status_code=404, detail="Vendor not found")
    
    return vendor


@router.put("/vendors/{vendor_id}", response_model=VendorResponse)
async def update_vendor(
    vendor_id: uuid.UUID,
    vendor_update: VendorUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Update a vendor"""
    result = await db.execute(
        select(Vendor).where(Vendor.id == vendor_id)
    )
    vendor = result.scalar_one_or_none()
    
    if not vendor:
        raise HTTPException(status_code=404, detail="Vendor not found")
    
    update_data = vendor_update.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        setattr(vendor, field, value)
    
    await db.commit()
    await db.refresh(vendor)
    return vendor


@router.delete("/vendors/{vendor_id}", status_code=204)
async def delete_vendor(
    vendor_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Delete a vendor"""
    result = await db.execute(
        select(Vendor).where(Vendor.id == vendor_id)
    )
    vendor = result.scalar_one_or_none()
    
    if not vendor:
        raise HTTPException(status_code=404, detail="Vendor not found")
    
    await db.delete(vendor)
    await db.commit()
    return None


# ============================================
# WASTE LOG ENDPOINTS
# ============================================

@router.post("/waste", response_model=WasteLogResponse, status_code=201)
async def log_waste(
    waste: WasteLogCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Log waste for an inventory item"""
    new_waste = WasteLog(**waste.model_dump())
    db.add(new_waste)
    
    # Reduce inventory quantity if item is specified
    if waste.inventory_item_id:
        result = await db.execute(
            select(InventoryItem).where(InventoryItem.id == waste.inventory_item_id)
        )
        item = result.scalar_one_or_none()
        if item:
            item.on_hand_quantity -= waste.quantity
    
    await db.commit()
    await db.refresh(new_waste)
    return new_waste


@router.get("/waste/{restaurant_id}", response_model=List[WasteLogResponse])
async def get_waste_logs(
    restaurant_id: uuid.UUID,
    start_date: Optional[date] = Query(None),
    end_date: Optional[date] = Query(None),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Get waste logs for a restaurant"""
    query = select(WasteLog).where(WasteLog.restaurant_id == restaurant_id)
    
    if start_date:
        query = query.where(WasteLog.logged_at >= start_date)
    if end_date:
        query = query.where(WasteLog.logged_at <= end_date)
    
    result = await db.execute(query.order_by(WasteLog.logged_at.desc()))
    logs = result.scalars().all()
    return logs


# ============================================
# RECIPE ENDPOINTS
# ============================================

@router.post("/recipes", response_model=RecipeResponse, status_code=201)
async def create_recipe(
    recipe: RecipeCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Link an inventory item to a menu item (create recipe)"""
    new_recipe = Recipe(**recipe.model_dump())
    db.add(new_recipe)
    await db.commit()
    await db.refresh(new_recipe)
    return new_recipe


@router.get("/recipes/menu-item/{menu_item_id}", response_model=List[RecipeResponse])
async def get_recipes_for_menu_item(
    menu_item_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Get all recipes (ingredients) for a menu item"""
    result = await db.execute(
        select(Recipe).where(Recipe.menu_item_id == menu_item_id)
    )
    recipes = result.scalars().all()
    return recipes


@router.delete("/recipes/{recipe_id}", status_code=204)
async def delete_recipe(
    recipe_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Delete a recipe"""
    result = await db.execute(
        select(Recipe).where(Recipe.id == recipe_id)
    )
    recipe = result.scalar_one_or_none()
    
    if not recipe:
        raise HTTPException(status_code=404, detail="Recipe not found")
    
    await db.delete(recipe)
    await db.commit()
    return None


# ============================================
# DASHBOARD / ANALYTICS ENDPOINTS
# ============================================

@router.get("/dashboard/{restaurant_id}", response_model=InventoryDashboardResponse)
async def get_inventory_dashboard(
    restaurant_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Get inventory dashboard data"""
    # Get all inventory items
    result = await db.execute(
        select(InventoryItem).where(InventoryItem.restaurant_id == restaurant_id)
    )
    items = result.scalars().all()
    
    # Calculate metrics
    total_value = sum(item.total_value for item in items)
    low_stock_count = sum(1 for item in items if item.is_low_stock)
    
    # Get expiring items (within 7 days)
    today = date.today()
    expiring_soon = [
        item for item in items 
        if item.expiry_date and item.expiry_date <= today + timedelta(days=7)
    ]
    expiring_soon_count = len(expiring_soon)
    
    # Get waste data
    today_start = datetime.combine(today, datetime.min.time())
    yesterday_start = datetime.combine(today - timedelta(days=1), datetime.min.time())
    
    # Waste today
    result = await db.execute(
        select(func.sum(WasteLog.waste_value)).where(
            and_(
                WasteLog.restaurant_id == restaurant_id,
                WasteLog.logged_at >= today_start
            )
        )
    )
    waste_today = result.scalar() or 0
    
    # Waste yesterday
    result = await db.execute(
        select(func.sum(WasteLog.waste_value)).where(
            and_(
                WasteLog.restaurant_id == restaurant_id,
                WasteLog.logged_at >= yesterday_start,
                WasteLog.logged_at < today_start
            )
        )
    )
    waste_yesterday = result.scalar() or 0
    
    # Generate alerts
    alerts = []
    
    # Low stock alerts
    for item in items:
        if item.is_low_stock:
            alerts.append(InventoryAlert(
                alert_type="low_stock",
                item_id=item.id,
                item_name=item.item_name,
                message=f"{item.item_name} is low on stock ({item.on_hand_quantity} {item.purchase_unit})",
                severity="high" if item.on_hand_quantity == 0 else "medium"
            ))
    
    # Expiring alerts
    for item in expiring_soon:
        days_until_expiry = (item.expiry_date - today).days
        alerts.append(InventoryAlert(
            alert_type="expiring_soon",
            item_id=item.id,
            item_name=item.item_name,
            message=f"{item.item_name} expires in {days_until_expiry} days",
            severity="high" if days_until_expiry <= 2 else "medium"
        ))
    
    return InventoryDashboardResponse(
        total_inventory_value=total_value,
        low_stock_count=low_stock_count,
        expiring_soon_count=expiring_soon_count,
        pending_transfers=0,  # TODO: Implement transfers
        waste_today=waste_today,
        waste_yesterday=waste_yesterday,
        alerts=alerts
    )


@router.get("/categories/{restaurant_id}", response_model=List[str])
async def get_inventory_categories(
    restaurant_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Get unique inventory categories for a restaurant"""
    result = await db.execute(
        select(InventoryItem.category)
        .where(
            and_(
                InventoryItem.restaurant_id == restaurant_id,
                InventoryItem.category.isnot(None)
            )
        )
        .distinct()
    )
    categories = [row[0] for row in result.all()]
    return categories


@router.get("/locations/{restaurant_id}", response_model=List[str])
async def get_inventory_locations(
    restaurant_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Get unique storage locations for a restaurant"""
    result = await db.execute(
        select(InventoryItem.location)
        .where(
            and_(
                InventoryItem.restaurant_id == restaurant_id,
                InventoryItem.location.isnot(None)
            )
        )
        .distinct()
    )
    locations = [row[0] for row in result.all()]
    return locations