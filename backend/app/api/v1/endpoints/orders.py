"""
Order endpoints.
Create and manage orders.
"""
from app.models.table_management import Table

from typing import Any, Dict, List, Optional
from uuid import UUID
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from pydantic import BaseModel

from app.db.session import get_db
from app.core.dependencies import get_current_user
from app.models.user import User
from app.models.restaurant import Restaurant
from app.schemas.order import (
    OrderCreate,
    OrderResponse,
    OrderStatusUpdate,
    AddItemsToOrder,
)
from app.schemas.loyalty import LoyaltyEarnRequest
from app.services.order_service import (
    create_order,
    get_restaurant_orders,
    get_order_by_id,
    update_order_status,
    get_customer_orders,
    add_items_to_order,
)
from app.api.v1.endpoints.loyalty import award_loyalty_points
from app.schemas.customer import CustomerSync
from app.api.v1.endpoints.customers import sync_customer_from_order
from datetime import datetime 
from app.models.customer import Customer
from sqlalchemy import select
from sqlalchemy.orm import selectinload
from app.models.order import Order, OrderItem
from app.models.customer import Customer 

router = APIRouter()


# ========================================
# SCHEMA FOR ITEM STATUS UPDATE
# ========================================
class ItemStatusUpdate(BaseModel):
    """Schema for updating individual item status."""
    status: str  # pending, accepted, preparing, ready, served, cancelled


class ItemStatusResponse(BaseModel):
    """Response for item status update."""
    success: bool
    item_id: str
    item_name: str
    old_status: str
    new_status: str
    order_id: str
    order_status: str  # Updated order status based on items


@router.post("/", status_code=status.HTTP_201_CREATED)
async def create_new_order(
    data: OrderCreate,
    db: AsyncSession = Depends(get_db)
):
    """
    Create a new order.
    
    For dine-in orders with a table_id:
    - If there's an existing active order for the same table, add items to that order
    - Otherwise, create a new order
    """
    
    # ========================================
    # CHECK FOR EXISTING DINE-IN ORDER ON SAME TABLE
    # ========================================
    if data.order_type == "dine_in" and data.table_id:
        # Check if there's an active order for this table (get the most recent one)
        result = await db.execute(
            select(Order)
            .options(selectinload(Order.items))
            .where(
                Order.table_id == data.table_id,
                Order.restaurant_id == data.restaurant_id,
                Order.status.in_(['pending', 'accepted', 'preparing', 'ready'])
            )
            .order_by(Order.created_at.desc())
            .limit(1)
        )
        existing_order = result.scalars().first()
        
        if existing_order:
            # Add items to existing order instead of creating new one
            print(f"📋 Found existing order {existing_order.order_number} for table {data.table_number}")
            
            # Calculate new items total
            new_items_total = sum(
                item.unit_price * item.quantity 
                for item in data.items
            )
            
            # Add new items to existing order
            for item_data in data.items:
                new_item = OrderItem(
                    order_id=existing_order.id,
                    menu_item_id=item_data.menu_item_id if hasattr(item_data, 'menu_item_id') else None,
                    item_name=item_data.item_name,
                    quantity=item_data.quantity,
                    unit_price=item_data.unit_price,
                    total_price=item_data.unit_price * item_data.quantity,
                    variant=item_data.variant if hasattr(item_data, 'variant') else None,
                    customizations=item_data.customizations if hasattr(item_data, 'customizations') else None,
                    status='pending'  # New items start as pending
                )
                db.add(new_item)
            
            # Update order totals
            existing_order.subtotal = float(existing_order.subtotal) + float(new_items_total)
            existing_order.total_amount = float(existing_order.total_amount) + float(new_items_total)
            
            # Update table current_bill
            try:
                table_result = await db.execute(
                    select(Table).where(Table.id == data.table_id)
                )
                table = table_result.scalar_one_or_none()
                if table:
                    table.current_bill = float(existing_order.total_amount)
            except Exception as e:
                print(f"❌ Table bill update error: {str(e)}")
            
            await db.commit()
            
            # Reload order with new items
            result = await db.execute(
                select(Order)
                .options(selectinload(Order.items))
                .where(Order.id == existing_order.id)
            )
            order = result.scalar_one()
            
            print(f"✅ Added {len(data.items)} items to existing order {order.order_number}")
            
            return {
                "success": True,
                "order_id": str(order.id),
                "order_number": order.order_number,
                "customer_record_id": str(order.customer_record_id) if order.customer_record_id else None,
                "total_amount": float(order.total_amount),
                "items_count": len(order.items) if order.items else 0,
                "added_to_existing": True,
                "items": [
                    {
                        "id": str(item.id),
                        "name": item.item_name,
                        "quantity": item.quantity,
                        "variant": item.variant,
                        "customizations": item.customizations,
                        "status": item.status if hasattr(item, 'status') else "pending"
                    }
                    for item in (order.items or [])
                ]
            }
    
    # ========================================
    # CREATE NEW ORDER (for takeaway/delivery or new dine-in)
    # ========================================
    order = await create_order(data, None, db)
    
    # ========================================
    # SYNC CUSTOMER
    # ========================================
    if data.customer_phone:
        try:
            sync_data = CustomerSync(
                restaurant_id=data.restaurant_id,
                phone=data.customer_phone,
                name=data.customer_name,
                email=None,
                order_type=data.order_type,
                delivery_address=data.delivery_address if data.order_type == "delivery" else None,
                order_amount=data.total_amount
            )
            
            sync_response = await sync_customer_from_order(sync_data, db)
            
            if sync_response.success and sync_response.customer_id:
                order.customer_record_id = sync_response.customer_id
                await db.commit()
                
                # Reload order
                result = await db.execute(
                    select(Order)
                    .options(selectinload(Order.items))
                    .where(Order.id == order.id)
                )
                order = result.scalar_one()
                
                print(f"✅ Customer synced: {sync_response.message}")
        
        except Exception as e:
            print(f"❌ Customer sync error: {str(e)}")
            import traceback
            traceback.print_exc()
    
    # ========================================
    # UPDATE TABLE STATUS (for dine_in orders)
    # ========================================
    if data.order_type == "dine_in" and data.table_id:
        try:
            result = await db.execute(
                select(Table).where(Table.id == data.table_id)
            )
            table = result.scalar_one_or_none()
            
            if table:
                table.status = "occupied"
                table.current_bill = float(data.total_amount)
                table.occupied_since = datetime.utcnow()
                await db.commit()
                print(f"✅ Table {table.number} status updated to occupied")
        
        except Exception as e:
            print(f"❌ Table status update error: {str(e)}")
    
    # ========================================
    # RETURN RESPONSE
    # ========================================
    return {
        "success": True,
        "order_id": str(order.id),
        "order_number": order.order_number,
        "customer_record_id": str(order.customer_record_id) if order.customer_record_id else None,
        "total_amount": float(order.total_amount),
        "items_count": len(order.items) if order.items else 0,
        "items": [
            {
                "id": str(item.id),
                "name": item.item_name,
                "quantity": item.quantity,
                "variant": item.variant,
                "customizations": item.customizations,
                "status": item.status if hasattr(item, 'status') else "pending"
            }
            for item in (order.items or [])
        ]
    }

@router.get("/restaurant/{restaurant_id}")
async def get_orders_for_restaurant(
    restaurant_id: UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """
    Get all orders for a restaurant.
    
    **Requires authentication** and restaurant ownership.
    
    Returns orders sorted by most recent first, with item statuses included.
    """
    # Check ownership
    result = await db.execute(
        select(Restaurant).where(Restaurant.id == restaurant_id)
    )
    restaurant = result.scalar_one_or_none()
    
    if not restaurant or restaurant.owner_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You don't have permission to view orders for this restaurant"
        )
    
    # Get orders with items eagerly loaded
    result = await db.execute(
        select(Order)
        .options(selectinload(Order.items))
        .where(Order.restaurant_id == restaurant_id)
        .order_by(Order.created_at.desc())
    )
    orders = result.scalars().all()
    
    # Transform to dict with item statuses explicitly included
    orders_data = []
    for order in orders:
        order_dict = {
            "id": str(order.id),
            "restaurant_id": str(order.restaurant_id),
            "order_number": order.order_number,
            "order_type": order.order_type,
            "order_source": order.order_source,
            "customer_id": str(order.customer_id) if order.customer_id else None,
            "customer_record_id": str(order.customer_record_id) if order.customer_record_id else None,
            "customer_name": order.customer_name,
            "customer_phone": order.customer_phone,
            "delivery_address": order.delivery_address,
            "table_id": str(order.table_id) if order.table_id else None,
            "table_number": order.table_number,
            "status": order.status,
            "subtotal": float(order.subtotal) if order.subtotal else 0,
            "discount_amount": float(order.discount_amount) if order.discount_amount else 0,
            "delivery_charges": float(order.delivery_charges) if order.delivery_charges else 0,
            "tax_amount": float(order.tax_amount) if order.tax_amount else 0,
            "total_amount": float(order.total_amount) if order.total_amount else 0,
            "payment_method": order.payment_method,
            "payment_status": order.payment_status,
            "special_instructions": order.special_instructions,
            "created_at": order.created_at.isoformat() if order.created_at else None,
            "updated_at": order.updated_at.isoformat() if order.updated_at else None,
            "accepted_at": order.accepted_at.isoformat() if order.accepted_at else None,
            "completed_at": order.completed_at.isoformat() if order.completed_at else None,
            "cancelled_at": order.cancelled_at.isoformat() if order.cancelled_at else None,
            "items": [
                {
                    "id": str(item.id),
                    "id": str(item.id),  # IMPORTANT: Include item ID for per-item operations!
                    "order_id": str(item.order_id),
                    "menu_item_id": str(item.menu_item_id) if item.menu_item_id else None,
                    "item_name": item.item_name,
                    "quantity": item.quantity,
                    "unit_price": float(item.unit_price) if item.unit_price else 0,
                    "total_price": float(item.total_price) if item.total_price else 0,
                    "variant": item.variant,
                    "customizations": item.customizations,
                    "status": item.status or "pending",  # IMPORTANT: Include item status!
                    "created_at": item.created_at.isoformat() if item.created_at else None,
                }
                for item in order.items
            ]
        }
        orders_data.append(order_dict)
    
    return orders_data


@router.get("/my-orders", response_model=List[OrderResponse])
async def get_my_orders(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """
    Get all orders placed by current user.
    
    **Requires authentication.**
    
    Returns your order history.
    """
    orders = await get_customer_orders(current_user, db)
    return orders


@router.get("/{order_id}", response_model=OrderResponse)
async def get_order(
    order_id: UUID,
    db: AsyncSession = Depends(get_db)
):
    """
    Get order by ID.
    
    **Public endpoint** - no authentication required.
    """
    order = await get_order_by_id(order_id, db)
    
    if not order:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Order not found"
        )
    
    return order

@router.put("/{order_id}/status", response_model=OrderResponse)
async def update_status(
    order_id: UUID,
    data: OrderStatusUpdate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """Update order status."""
    
    order = await update_order_status(order_id, data.status, current_user, db)
    
    if not order:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Order not found or you don't have permission"
        )
    
    # ========================================
    # WHEN ORDER COMPLETES
    # ========================================
    if data.status == "completed":
        
        # Update payment status to paid
        order.payment_status = "paid"
        
        # ========================================
        # CHECK IF ALL ORDERS FOR THIS TABLE ARE COMPLETED
        # ========================================
        if order.table_id:
            try:
                # Check for any remaining active orders on this table
                result = await db.execute(
                    select(Order)
                    .where(
                        Order.table_id == order.table_id,
                        Order.id != order.id,  # Exclude current order
                        Order.status.notin_(['completed', 'cancelled'])
                    )
                )
                remaining_orders = result.scalars().all()
                
                # Only clear table if no remaining active orders
                if len(remaining_orders) == 0:
                    result = await db.execute(
                        select(Table).where(Table.id == order.table_id)
                    )
                    table = result.scalar_one_or_none()
                    
                    if table:
                        table.status = "available"
                        table.current_bill = 0
                        table.current_guests = None
                        table.occupied_since = None
                        print(f"✅ Table {table.number} cleared - status: available, bill: 0")
                else:
                    # Recalculate bill for remaining orders
                    result = await db.execute(
                        select(Table).where(Table.id == order.table_id)
                    )
                    table = result.scalar_one_or_none()
                    
                    if table:
                        new_bill = 0.0
                        for remaining_order in remaining_orders:
                            # Load items for this order
                            result = await db.execute(
                                select(Order)
                                .options(selectinload(Order.items))
                                .where(Order.id == remaining_order.id)
                            )
                            order_with_items = result.scalar_one_or_none()
                            if order_with_items:
                                for item in order_with_items.items:
                                    if item.status != 'cancelled':
                                        new_bill += float(item.total_price or 0)
                        
                        # Add 18% tax
                        new_bill = new_bill * 1.18
                        table.current_bill = new_bill
                        print(f"✅ Table {table.number} updated - {len(remaining_orders)} orders remaining, bill: ₹{new_bill:.2f}")
                
                await db.commit()
            
            except Exception as e:
                print(f"❌ Table status update error: {str(e)}")
        
        # ========================================
        # 1. LOYALTY INTEGRATION
        # ========================================
        if order.customer_id:
            try:
                result = await db.execute(
                    select(Restaurant).where(Restaurant.id == order.restaurant_id)
                )
                restaurant = result.scalar_one_or_none()
                
                if restaurant and restaurant.loyalty_enabled:
                    earn_request = LoyaltyEarnRequest(
                        customer_id=order.customer_id,
                        restaurant_id=order.restaurant_id,
                        order_id=order.id,
                        order_amount=order.total_amount
                    )
                    
                    loyalty_response = await award_loyalty_points(earn_request, db)
                    
                    if loyalty_response.success:
                        print(f"✅ Loyalty: Awarded {loyalty_response.points_earned} points")
            
            except Exception as e:
                print(f"❌ Loyalty error: {str(e)}")
        
        # ========================================
        # 2. UPDATE CUSTOMER STATS
        # ========================================
        if order.customer_record_id:
            try:
                # Get customer record from customers table
                result = await db.execute(
                    select(Customer).where(Customer.id == order.customer_record_id)
                )
                customer = result.scalar_one_or_none()
                
                if customer:
                    # Update favorite items
                    items = customer.favorite_items or []
                    
                    for order_item in order.items:
                        # Find if item already exists in favorites
                        existing_item = next(
                            (item for item in items if item.get('name') == order_item.item_name),
                            None
                        )
                        
                        if existing_item:
                            # Increment count
                            existing_item['count'] = existing_item.get('count', 0) + order_item.quantity
                        else:
                            # Add new favorite
                            items.append({
                                'name': order_item.item_name,
                                'count': order_item.quantity,
                                'first_ordered': datetime.utcnow().isoformat()
                            })
                    
                    # Sort by count (most ordered first)
                    items.sort(key=lambda x: x.get('count', 0), reverse=True)
                    customer.favorite_items = items
                    
                    await db.commit()
                    print(f"✅ Customer stats updated for {customer.phone}")
            
            except Exception as e:
                print(f"❌ Customer stats update error: {str(e)}")
    
    return order


# ========================================
# NEW: PER-ITEM STATUS UPDATE ENDPOINT
# ========================================
@router.put("/{order_id}/items/{item_id}/status")
async def update_item_status(
    order_id: UUID,
    item_id: UUID,
    data: ItemStatusUpdate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """
    Update status of a specific item in an order.
    
    **Requires authentication** and restaurant ownership.
    
    Valid statuses: pending, accepted, preparing, ready, served, cancelled
    
    The order status is automatically calculated based on item statuses:
    - All items ready/served → Order status: ready
    - Any item preparing → Order status: preparing
    - Any item accepted → Order status: accepted
    - All items cancelled → Order status: cancelled
    """
    
    valid_statuses = ['pending', 'accepted', 'preparing', 'ready', 'served', 'cancelled']
    
    if data.status not in valid_statuses:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Invalid status. Must be one of: {', '.join(valid_statuses)}"
        )
    
    # Get order with items
    result = await db.execute(
        select(Order)
        .options(selectinload(Order.items))
        .where(Order.id == order_id)
    )
    order = result.scalar_one_or_none()
    
    if not order:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Order not found"
        )
    
    # Check ownership - get restaurant and verify user owns it
    result = await db.execute(
        select(Restaurant).where(Restaurant.id == order.restaurant_id)
    )
    restaurant = result.scalar_one_or_none()
    
    if not restaurant or restaurant.owner_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You don't have permission to update this order"
        )
    
    # Find the specific item
    target_item = None
    for item in order.items:
        if str(item.id) == str(item_id):
            target_item = item
            break
    
    if not target_item:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Item not found in this order"
        )
    
    # Store old status
    old_status = target_item.status if hasattr(target_item, 'status') and target_item.status else 'pending'
    
    # Update item status
    target_item.status = data.status
    
    # ========================================
    # CALCULATE NEW ORDER STATUS BASED ON ITEMS
    # ========================================
    item_statuses = [
        (item.status if hasattr(item, 'status') and item.status else 'pending')
        for item in order.items
    ]
    
    non_cancelled = [s for s in item_statuses if s != 'cancelled']
    
    if len(non_cancelled) == 0:
        # All items cancelled
        new_order_status = 'cancelled'
    elif all(s in ['ready', 'served'] for s in non_cancelled):
        # All active items ready or served
        new_order_status = 'ready'
    elif any(s == 'preparing' for s in non_cancelled):
        # Any item preparing
        new_order_status = 'preparing'
    elif any(s == 'accepted' for s in non_cancelled):
        # Any item accepted
        new_order_status = 'accepted'
    else:
        # Default to pending
        new_order_status = 'pending'
    
    # Update order status if changed
    order.status = new_order_status
    
    # ========================================
    # UPDATE TABLE current_bill IF DINE-IN ORDER
    # ========================================
    if order.table_id and order.order_type == 'dine_in':
        try:
            # Calculate new bill from non-cancelled items across all table orders
            result = await db.execute(
                select(Order)
                .options(selectinload(Order.items))
                .where(
                    Order.table_id == order.table_id,
                    Order.order_type == 'dine_in',
                    Order.status.notin_(['completed', 'cancelled'])
                )
            )
            table_orders = result.scalars().all()
            
            # Calculate total from non-cancelled items
            new_bill = 0.0
            for table_order in table_orders:
                for item in table_order.items:
                    if item.status != 'cancelled':
                        new_bill += float(item.total_price or 0)
            
            # Add 18% tax
            new_bill = new_bill * 1.18
            
            # Update table
            result = await db.execute(
                select(Table).where(Table.id == order.table_id)
            )
            table = result.scalar_one_or_none()
            if table:
                table.current_bill = new_bill
                print(f"✅ Updated table {table.number} current_bill to ₹{new_bill:.2f}")
        except Exception as e:
            print(f"❌ Error updating table bill: {str(e)}")
    
    await db.commit()
    
    print(f"✅ Item '{target_item.item_name}' status: {old_status} → {data.status}")
    print(f"✅ Order status updated to: {new_order_status}")
    
    return {
        "success": True,
        "item_id": str(item_id),
        "item_name": target_item.item_name,
        "old_status": old_status,
        "new_status": data.status,
        "order_id": str(order_id),
        "order_status": new_order_status
    }


# ========================================
# NEW: BULK UPDATE ALL ITEMS STATUS (for Accept/Reject All)
# ========================================
class BulkItemStatusUpdate(BaseModel):
    """Schema for bulk updating all items in an order."""
    status: str  # pending, accepted, preparing, ready, served, cancelled


@router.put("/{order_id}/items/bulk-status")
async def update_all_items_status(
    order_id: UUID,
    data: BulkItemStatusUpdate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """
    Update status of ALL items in an order at once.
    
    Useful for "Accept All" or "Reject All" actions on takeaway orders.
    
    **Requires authentication** and restaurant ownership.
    """
    
    valid_statuses = ['pending', 'accepted', 'preparing', 'ready', 'served', 'cancelled']
    
    if data.status not in valid_statuses:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Invalid status. Must be one of: {', '.join(valid_statuses)}"
        )
    
    # Get order with items
    result = await db.execute(
        select(Order)
        .options(selectinload(Order.items))
        .where(Order.id == order_id)
    )
    order = result.scalar_one_or_none()
    
    if not order:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Order not found"
        )
    
    # Check ownership
    result = await db.execute(
        select(Restaurant).where(Restaurant.id == order.restaurant_id)
    )
    restaurant = result.scalar_one_or_none()
    
    if not restaurant or restaurant.owner_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You don't have permission to update this order"
        )
    
    # Update all items
    updated_count = 0
    for item in order.items:
        item.status = data.status
        updated_count += 1
    
    # Calculate order status
    if data.status == 'cancelled':
        order.status = 'cancelled'
    elif data.status in ['ready', 'served']:
        order.status = 'ready'
    elif data.status == 'preparing':
        order.status = 'preparing'
    elif data.status == 'accepted':
        order.status = 'accepted'
    else:
        order.status = 'pending'
    
    # ========================================
    # UPDATE TABLE current_bill IF DINE-IN ORDER
    # ========================================
    if order.table_id and order.order_type == 'dine_in':
        try:
            # Calculate new bill from non-cancelled items across all table orders
            result = await db.execute(
                select(Order)
                .options(selectinload(Order.items))
                .where(
                    Order.table_id == order.table_id,
                    Order.order_type == 'dine_in',
                    Order.status.notin_(['completed', 'cancelled'])
                )
            )
            table_orders = result.scalars().all()
            
            # Calculate total from non-cancelled items
            new_bill = 0.0
            for table_order in table_orders:
                for item in table_order.items:
                    if item.status != 'cancelled':
                        new_bill += float(item.total_price or 0)
            
            # Add 18% tax
            new_bill = new_bill * 1.18
            
            # Update table
            result = await db.execute(
                select(Table).where(Table.id == order.table_id)
            )
            table = result.scalar_one_or_none()
            if table:
                table.current_bill = new_bill
                print(f"✅ Updated table {table.number} current_bill to ₹{new_bill:.2f}")
        except Exception as e:
            print(f"❌ Error updating table bill: {str(e)}")
    
    await db.commit()
    
    print(f"✅ Bulk update: {updated_count} items → {data.status}")
    print(f"✅ Order status: {order.status}")
    
    return {
        "success": True,
        "order_id": str(order_id),
        "items_updated": updated_count,
        "new_status": data.status,
        "order_status": order.status
    }


@router.post("/{order_id}/add-items", response_model=OrderResponse)
async def add_items(
    order_id: UUID,
    data: AddItemsToOrder,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """Add items to an existing order."""
    
    order = await add_items_to_order(order_id, data.items, current_user, db)
    
    if not order:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Order not found, you don't have permission, or order is already completed/cancelled"
        )
    
    # Update table current_bill if it's a dine_in order
    if order.table_id:
        try:
            result = await db.execute(
                select(Table).where(Table.id == order.table_id)
            )
            table = result.scalar_one_or_none()
            
            if table:
                # Recalculate total bill from all active orders for this table
                orders_result = await db.execute(
                    select(Order)
                    .where(
                        Order.table_id == order.table_id,
                        Order.status.in_(['pending', 'accepted', 'preparing', 'ready'])
                    )
                )
                active_orders = orders_result.scalars().all()
                total_bill = sum(float(o.total_amount) for o in active_orders)
                table.current_bill = total_bill
                await db.commit()
        
        except Exception as e:
            print(f"❌ Table bill update error: {str(e)}")
    
    return order