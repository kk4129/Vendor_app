"""
Menu endpoints.
CRUD operations for menu categories and items.
"""

from typing import List
from uuid import UUID
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.session import get_db
from app.core.dependencies import get_current_user
from app.models.user import User
from app.schemas.menu import (
    MenuCategoryCreate,
    MenuCategoryResponse,
    MenuItemCreate,
    MenuItemUpdate,
    MenuItemResponse,
)
from app.services.menu_service import (
    create_category,
    get_categories,
    create_menu_item,
    get_menu_items,
    get_menu_item_by_id,
    update_menu_item,
    delete_menu_item,
)


router = APIRouter()


# Category Endpoints
@router.post("/categories", response_model=MenuCategoryResponse, status_code=status.HTTP_201_CREATED)
async def create_menu_category(
    data: MenuCategoryCreate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """
    Create menu category.
    
    **Requires authentication** and restaurant ownership.
    """
    category = await create_category(data, current_user, db)
    
    if not category:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You don't own this restaurant"
        )
    
    return category


@router.get("/categories/{restaurant_id}", response_model=List[MenuCategoryResponse])
async def get_menu_categories(
    restaurant_id: UUID,
    db: AsyncSession = Depends(get_db)
):
    """
    Get all categories for a restaurant.
    
    **Public endpoint** - no authentication required.
    """
    categories = await get_categories(restaurant_id, db)
    return categories


# Menu Item Endpoints
@router.post("/items", response_model=MenuItemResponse, status_code=status.HTTP_201_CREATED)
async def create_item(
    data: MenuItemCreate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """
    Create menu item.
    
    **Requires authentication** and restaurant ownership.
    
    Example:
```json
    {
      "restaurant_id": "uuid",
      "category_id": "uuid",
      "name": "Chicken Biryani",
      "description": "Authentic Hyderabadi style",
      "base_price": 200,
      "type": "non_veg",
      "spice_level": 3,
      "variants": [
        {"name": "Half", "price": 120},
        {"name": "Full", "price": 200}
      ],
      "addons": [
        {"name": "Extra Raita", "price": 30}
      ]
    }
```
    """
    item = await create_menu_item(data, current_user, db)
    
    if not item:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You don't own this restaurant"
        )
    
    return item


@router.get("/items/{restaurant_id}", response_model=List[MenuItemResponse])
async def get_items(
    restaurant_id: UUID,
    db: AsyncSession = Depends(get_db)
):
    """
    Get all menu items for a restaurant.
    
    **Public endpoint** - no authentication required.
    """
    items = await get_menu_items(restaurant_id, db)
    return items


@router.put("/items/{item_id}", response_model=MenuItemResponse)
async def update_item(
    item_id: UUID,
    data: MenuItemUpdate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """
    Update menu item.
    
    **Requires authentication** and restaurant ownership.
    """
    item = await update_menu_item(item_id, data, current_user, db)
    
    if not item:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Item not found or you don't have permission"
        )
    
    return item


@router.delete("/items/{item_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_item(
    item_id: UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """
    Delete menu item.
    
    **Requires authentication** and restaurant ownership.
    """
    success = await delete_menu_item(item_id, current_user, db)
    
    if not success:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Item not found or you don't have permission"
        )
    
    return None