"""
Menu service.
Business logic for menu management.
"""

from typing import List, Optional
from uuid import UUID
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from app.models.menu import MenuCategory, MenuItem
from app.models.restaurant import Restaurant
from app.models.user import User
from app.schemas.menu import (
    MenuCategoryCreate,
    MenuItemCreate,
    MenuItemUpdate,
)


async def verify_restaurant_ownership(
    restaurant_id: UUID,
    owner: User,
    db: AsyncSession
) -> bool:
    """Verify user owns the restaurant."""
    result = await db.execute(
        select(Restaurant).where(
            Restaurant.id == restaurant_id,
            Restaurant.owner_id == owner.id
        )
    )
    return result.scalars().first() is not None


# Category Services
async def create_category(
    data: MenuCategoryCreate,
    owner: User,
    db: AsyncSession
) -> Optional[MenuCategory]:
    """Create menu category."""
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
    """Get all categories for restaurant."""
    result = await db.execute(
        select(MenuCategory)
        .where(MenuCategory.restaurant_id == restaurant_id)
        .order_by(MenuCategory.display_order)
    )
    return result.scalars().all()


# Menu Item Services
async def create_menu_item(
    data: MenuItemCreate,
    owner: User,
    db: AsyncSession
) -> Optional[MenuItem]:
    """Create menu item."""
    # Verify ownership
    if not await verify_restaurant_ownership(data.restaurant_id, owner, db):
        return None
    
    # Convert variants and addons to dict format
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
        is_available=data.is_available,
        is_bestseller=data.is_bestseller,
    )
    
    db.add(menu_item)
    await db.commit()
    await db.refresh(menu_item)
    
    return menu_item


async def get_menu_items(
    restaurant_id: UUID,
    db: AsyncSession
) -> List[MenuItem]:
    """Get all menu items for restaurant."""
    result = await db.execute(
        select(MenuItem)
        .where(MenuItem.restaurant_id == restaurant_id)
        .order_by(MenuItem.category_id, MenuItem.display_order)
    )
    return result.scalars().all()


async def get_menu_item_by_id(
    item_id: UUID,
    db: AsyncSession
) -> Optional[MenuItem]:
    """Get menu item by ID."""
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
    """Update menu item."""
    # Get item
    item = await get_menu_item_by_id(item_id, db)
    if not item:
        return None
    
    # Verify ownership
    if not await verify_restaurant_ownership(item.restaurant_id, owner, db):
        return None
    
    # Update fields
    update_data = data.model_dump(exclude_unset=True)
    
    # Handle variants and addons
    if "variants" in update_data and update_data["variants"]:
        update_data["variants"] = [v.model_dump() for v in data.variants]
    if "addons" in update_data and update_data["addons"]:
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
    """Delete menu item."""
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