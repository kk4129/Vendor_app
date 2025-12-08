"""
Menu service.
Business logic for menu management.
"""

from typing import List, Optional
from uuid import UUID
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func

from app.models.menu import MenuCategory, MenuItem
from app.models.restaurant import Restaurant
from app.models.user import User
from app.schemas.menu import (
    MenuCategoryCreate,
    MenuCategoryUpdate,
    MenuItemCreate,
    MenuItemUpdate,
)


# =============================================================================
# Helper Functions
# =============================================================================

async def verify_restaurant_ownership(
    restaurant_id: UUID,
    owner: User,
    db: AsyncSession
) -> bool:
    """
    Verify user owns the restaurant.
    
    Args:
        restaurant_id: The restaurant to check
        owner: The user claiming ownership
        db: Database session
        
    Returns:
        True if user owns the restaurant, False otherwise
    """
    result = await db.execute(
        select(Restaurant).where(
            Restaurant.id == restaurant_id,
            Restaurant.owner_id == owner.id
        )
    )
    return result.scalars().first() is not None


# =============================================================================
# Category Services
# =============================================================================

async def create_category(
    data: MenuCategoryCreate,
    owner: User,
    db: AsyncSession
) -> Optional[MenuCategory]:
    """
    Create menu category.
    
    Args:
        data: Category creation data
        owner: User creating the category (must own restaurant)
        db: Database session
        
    Returns:
        Created category or None if user doesn't own restaurant
    """
    # Verify ownership
    if not await verify_restaurant_ownership(data.restaurant_id, owner, db):
        return None
    
    category = MenuCategory(
        restaurant_id=data.restaurant_id,
        name=data.name,
        display_order=data.display_order,
    )
    
    db.add(category)
    await db.commit()
    await db.refresh(category)
    
    return category


async def get_categories(
    restaurant_id: UUID,
    db: AsyncSession
) -> List[MenuCategory]:
    """
    Get all categories for restaurant.
    
    Args:
        restaurant_id: Restaurant to get categories for
        db: Database session
        
    Returns:
        List of categories ordered by display_order
    """
    result = await db.execute(
        select(MenuCategory)
        .where(MenuCategory.restaurant_id == restaurant_id)
        .order_by(MenuCategory.display_order)
    )
    return result.scalars().all()


async def get_category_by_id(
    category_id: UUID,
    db: AsyncSession
) -> Optional[MenuCategory]:
    """
    Get category by ID.
    
    Args:
        category_id: The category ID to find
        db: Database session
        
    Returns:
        Category if found, None otherwise
    """
    result = await db.execute(
        select(MenuCategory).where(MenuCategory.id == category_id)
    )
    return result.scalars().first()


async def update_category(
    category_id: UUID,
    data: MenuCategoryUpdate,
    owner: User,
    db: AsyncSession
) -> Optional[MenuCategory]:
    """
    Update menu category.
    
    Only updates fields that are provided (partial update).
    
    Args:
        category_id: Category to update
        data: Fields to update
        owner: User updating (must own restaurant)
        db: Database session
        
    Returns:
        Updated category or None if not found/not authorized
    """
    # Get category
    category = await get_category_by_id(category_id, db)
    if not category:
        return None
    
    # Verify ownership
    if not await verify_restaurant_ownership(category.restaurant_id, owner, db):
        return None
    
    # Update only provided fields
    update_data = data.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        setattr(category, field, value)
    
    await db.commit()
    await db.refresh(category)
    
    return category


async def delete_category(
    category_id: UUID,
    owner: User,
    db: AsyncSession
) -> tuple[bool, int]:
    """
    Delete menu category.
    
    Items in this category will have their category_id set to NULL
    (they become "uncategorized").
    
    Args:
        category_id: Category to delete
        owner: User deleting (must own restaurant)
        db: Database session
        
    Returns:
        Tuple of (success: bool, items_affected: int)
    """
    # Get category
    category = await get_category_by_id(category_id, db)
    if not category:
        return False, 0
    
    # Verify ownership
    if not await verify_restaurant_ownership(category.restaurant_id, owner, db):
        return False, 0
    
    # Count items in this category
    count_result = await db.execute(
        select(func.count(MenuItem.id))
        .where(MenuItem.category_id == category_id)
    )
    items_count = count_result.scalar() or 0
    
    # Set category_id to NULL for all items in this category
    # (This happens automatically due to ON DELETE SET NULL, but let's be explicit)
    if items_count > 0:
        items_result = await db.execute(
            select(MenuItem).where(MenuItem.category_id == category_id)
        )
        items = items_result.scalars().all()
        for item in items:
            item.category_id = None
    
    # Delete category
    await db.delete(category)
    await db.commit()
    
    return True, items_count


# =============================================================================
# Menu Item Services
# =============================================================================

async def create_menu_item(
    data: MenuItemCreate,
    owner: User,
    db: AsyncSession
) -> Optional[MenuItem]:
    """
    Create menu item.
    
    Args:
        data: Item creation data
        owner: User creating (must own restaurant)
        db: Database session
        
    Returns:
        Created item or None if not authorized
    """
    # Verify ownership
    if not await verify_restaurant_ownership(data.restaurant_id, owner, db):
        return None
    
    # Convert variants and addons to dict format for JSON storage
    variants_json = None
    if data.variants:
        variants_json = [v.model_dump() for v in data.variants]
    
    addons_json = None
    if data.addons:
        addons_json = [a.model_dump() for a in data.addons]
    
    menu_item = MenuItem(
        restaurant_id=data.restaurant_id,
        category_id=data.category_id,
        name=data.name,
        description=data.description,
        image_url=data.image_url,
        base_price=data.base_price,
        type=data.type,
        spice_level=data.spice_level,
        variants=variants_json,
        addons=addons_json,
        is_available=data.is_available if data.is_available is not None else True,
        is_bestseller=data.is_bestseller if data.is_bestseller is not None else False,
        display_order=data.display_order if data.display_order is not None else 0,
    )
    
    db.add(menu_item)
    await db.commit()
    await db.refresh(menu_item)
    
    return menu_item


async def get_menu_items(
    restaurant_id: UUID,
    db: AsyncSession,
    category_id: Optional[UUID] = None,
    is_available: Optional[bool] = None,
    search: Optional[str] = None,
) -> List[MenuItem]:
    """
    Get menu items for restaurant with optional filters.
    
    Args:
        restaurant_id: Restaurant to get items for
        db: Database session
        category_id: Filter by category (optional)
        is_available: Filter by availability (optional)
        search: Search in name/description (optional)
        
    Returns:
        List of items matching filters, ordered by category and display_order
    """
    query = select(MenuItem).where(MenuItem.restaurant_id == restaurant_id)
    
    # Apply filters
    if category_id is not None:
        query = query.where(MenuItem.category_id == category_id)
    
    if is_available is not None:
        query = query.where(MenuItem.is_available == is_available)
    
    if search:
        search_pattern = f"%{search}%"
        query = query.where(
            (MenuItem.name.ilike(search_pattern)) |
            (MenuItem.description.ilike(search_pattern))
        )
    
    query = query.order_by(MenuItem.category_id, MenuItem.display_order)
    
    result = await db.execute(query)
    return result.scalars().all()


async def get_menu_item_by_id(
    item_id: UUID,
    db: AsyncSession
) -> Optional[MenuItem]:
    """
    Get menu item by ID.
    
    Args:
        item_id: The item ID to find
        db: Database session
        
    Returns:
        Item if found, None otherwise
    """
    result = await db.execute(
        select(MenuItem).where(MenuItem.id == item_id)
    )
    return result.scalars().first()


async def update_menu_item(
    item_id: UUID,
    data: MenuItemUpdate,
    owner: User,
    db: AsyncSession
) -> Optional[MenuItem]:
    """
    Update menu item.
    
    Only updates fields that are provided (partial update).
    
    Args:
        item_id: Item to update
        data: Fields to update
        owner: User updating (must own restaurant)
        db: Database session
        
    Returns:
        Updated item or None if not found/not authorized
    """
    # Get item
    item = await get_menu_item_by_id(item_id, db)
    if not item:
        return None
    
    # Verify ownership
    if not await verify_restaurant_ownership(item.restaurant_id, owner, db):
        return None
    
    # Update fields
    update_data = data.model_dump(exclude_unset=True)
    
    # Handle variants and addons (convert Pydantic models to dicts)
    if "variants" in update_data and update_data["variants"] is not None:
        update_data["variants"] = [v.model_dump() for v in data.variants]
    if "addons" in update_data and update_data["addons"] is not None:
        update_data["addons"] = [a.model_dump() for a in data.addons]
    
    for field, value in update_data.items():
        setattr(item, field, value)
    
    await db.commit()
    await db.refresh(item)
    
    return item


async def delete_menu_item(
    item_id: UUID,
    owner: User,
    db: AsyncSession
) -> bool:
    """
    Delete menu item.
    
    Args:
        item_id: Item to delete
        owner: User deleting (must own restaurant)
        db: Database session
        
    Returns:
        True if deleted, False if not found/not authorized
    """
    # Get item
    item = await get_menu_item_by_id(item_id, db)
    if not item:
        return False
    
    # Verify ownership
    if not await verify_restaurant_ownership(item.restaurant_id, owner, db):
        return False
    
    await db.delete(item)
    await db.commit()
    
    return True


async def toggle_item_availability(
    item_id: UUID,
    owner: User,
    db: AsyncSession
) -> Optional[MenuItem]:
    """
    Toggle menu item availability (available <-> unavailable).
    
    This is the most common action - designed for ONE tap toggle.
    
    Args:
        item_id: Item to toggle
        owner: User toggling (must own restaurant)
        db: Database session
        
    Returns:
        Updated item or None if not found/not authorized
    """
    # Get item
    item = await get_menu_item_by_id(item_id, db)
    if not item:
        return None
    
    # Verify ownership
    if not await verify_restaurant_ownership(item.restaurant_id, owner, db):
        return None
    
    # Toggle availability
    item.is_available = not item.is_available
    
    await db.commit()
    await db.refresh(item)
    
    return item


async def duplicate_menu_item(
    item_id: UUID,
    owner: User,
    db: AsyncSession
) -> Optional[MenuItem]:
    """
    Duplicate menu item.
    
    Creates a copy of the item with "(Copy)" appended to the name.
    Useful for creating similar items quickly.
    
    Args:
        item_id: Item to duplicate
        owner: User duplicating (must own restaurant)
        db: Database session
        
    Returns:
        New duplicated item or None if not found/not authorized
    """
    # Get original item
    original = await get_menu_item_by_id(item_id, db)
    if not original:
        return None
    
    # Verify ownership
    if not await verify_restaurant_ownership(original.restaurant_id, owner, db):
        return None
    
    # Create duplicate
    duplicate = MenuItem(
        restaurant_id=original.restaurant_id,
        category_id=original.category_id,
        name=f"{original.name} (Copy)",
        description=original.description,
        image_url=original.image_url,
        base_price=original.base_price,
        type=original.type,
        spice_level=original.spice_level,
        variants=original.variants,  # JSON is copied as-is
        addons=original.addons,      # JSON is copied as-is
        is_available=True,           # New item starts as available
        is_bestseller=False,         # New item is not bestseller
        display_order=original.display_order + 1,  # Place after original
    )
    
    db.add(duplicate)
    await db.commit()
    await db.refresh(duplicate)
    
    return duplicate