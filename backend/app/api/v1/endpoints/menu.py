"""
Menu endpoints.
CRUD operations for menu categories and items.
"""

from typing import List, Optional
from uuid import UUID
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.session import get_db
from app.core.dependencies import get_current_user
from app.models.user import User
from app.schemas.menu import (
    # Category schemas
    MenuCategoryCreate,
    MenuCategoryUpdate,
    MenuCategoryResponse,
    DeleteCategoryResponse,
    # Item schemas
    MenuItemCreate,
    MenuItemUpdate,
    MenuItemResponse,
    ToggleAvailabilityResponse,
    DuplicateItemResponse,
)
from app.services.menu_service import (
    # Category services
    create_category,
    get_categories,
    get_category_by_id,
    update_category,
    delete_category,
    # Item services
    create_menu_item,
    get_menu_items,
    get_menu_item_by_id,
    update_menu_item,
    delete_menu_item,
    toggle_item_availability,
    duplicate_menu_item,
)


router = APIRouter()


# =============================================================================
# Category Endpoints
# =============================================================================

@router.post(
    "/categories",
    response_model=MenuCategoryResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Create menu category",
    tags=["Menu Categories"]
)
async def create_menu_category(
    data: MenuCategoryCreate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """
    Create a new menu category.
    
    **Requires authentication** and restaurant ownership.
    
    - **restaurant_id**: UUID of the restaurant
    - **name**: Category name (e.g., "Starters", "Main Course")
    - **display_order**: Order in which category appears (optional, default 0)
    """
    category = await create_category(data, current_user, db)
    
    if not category:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You don't own this restaurant"
        )
    
    return category


@router.get(
    "/categories/{restaurant_id}",
    response_model=List[MenuCategoryResponse],
    summary="Get all categories",
    tags=["Menu Categories"]
)
async def get_menu_categories(
    restaurant_id: UUID,
    db: AsyncSession = Depends(get_db)
):
    """
    Get all categories for a restaurant.
    
    **Public endpoint** - no authentication required.
    
    Returns categories ordered by `display_order`.
    """
    categories = await get_categories(restaurant_id, db)
    return categories


@router.put(
    "/categories/{category_id}",
    response_model=MenuCategoryResponse,
    summary="Update category",
    tags=["Menu Categories"]
)
async def update_menu_category(
    category_id: UUID,
    data: MenuCategoryUpdate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """
    Update a menu category.
    
    **Requires authentication** and restaurant ownership.
    
    Only provided fields will be updated (partial update).
    
    - **name**: New category name (optional)
    - **display_order**: New display order (optional)
    - **is_active**: Active status (optional)
    """
    category = await update_category(category_id, data, current_user, db)
    
    if not category:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Category not found or you don't have permission"
        )
    
    return category


@router.delete(
    "/categories/{category_id}",
    response_model=DeleteCategoryResponse,
    summary="Delete category",
    tags=["Menu Categories"]
)
async def delete_menu_category(
    category_id: UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """
    Delete a menu category.
    
    **Requires authentication** and restaurant ownership.
    
    **Important**: Items in this category will become "uncategorized" 
    (their category_id will be set to NULL). Items are NOT deleted.
    """
    success, items_affected = await delete_category(category_id, current_user, db)
    
    if not success:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Category not found or you don't have permission"
        )
    
    message = "Category deleted successfully"
    if items_affected > 0:
        message = f"Category deleted. {items_affected} item(s) moved to uncategorized."
    
    return DeleteCategoryResponse(
        success=True,
        items_affected=items_affected,
        message=message
    )


# =============================================================================
# Menu Item Endpoints
# =============================================================================

@router.post(
    "/items",
    response_model=MenuItemResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Create menu item",
    tags=["Menu Items"]
)
async def create_item(
    data: MenuItemCreate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """
    Create a new menu item.
    
    **Requires authentication** and restaurant ownership.
    
    **Example request body:**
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
    
    **Notes:**
    - If using `variants`, you can omit `base_price`
    - `type` must be one of: "veg", "non_veg", "egg"
    - `spice_level` is 1-5 (1=mild, 5=very hot)
    """
    item = await create_menu_item(data, current_user, db)
    
    if not item:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You don't own this restaurant"
        )
    
    return item


@router.get(
    "/items/{restaurant_id}",
    response_model=List[MenuItemResponse],
    summary="Get menu items",
    tags=["Menu Items"]
)
async def get_items(
    restaurant_id: UUID,
    category_id: Optional[UUID] = Query(None, description="Filter by category"),
    is_available: Optional[bool] = Query(None, description="Filter by availability"),
    search: Optional[str] = Query(None, description="Search in name/description"),
    db: AsyncSession = Depends(get_db)
):
    """
    Get menu items for a restaurant.
    
    **Public endpoint** - no authentication required.
    
    **Optional filters:**
    - `category_id`: Show only items in this category
    - `is_available`: Show only available (true) or unavailable (false) items
    - `search`: Search in item name and description
    
    **Examples:**
    - Get all items: `/items/{restaurant_id}`
    - Get available items: `/items/{restaurant_id}?is_available=true`
    - Search items: `/items/{restaurant_id}?search=chicken`
    - Filter by category: `/items/{restaurant_id}?category_id=xxx`
    - Combine filters: `/items/{restaurant_id}?category_id=xxx&is_available=true`
    """
    items = await get_menu_items(
        restaurant_id=restaurant_id,
        db=db,
        category_id=category_id,
        is_available=is_available,
        search=search,
    )
    return items


@router.get(
    "/items/detail/{item_id}",
    response_model=MenuItemResponse,
    summary="Get single menu item",
    tags=["Menu Items"]
)
async def get_item_by_id(
    item_id: UUID,
    db: AsyncSession = Depends(get_db)
):
    """
    Get a single menu item by ID.
    
    **Public endpoint** - no authentication required.
    """
    item = await get_menu_item_by_id(item_id, db)
    
    if not item:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Item not found"
        )
    
    return item


@router.put(
    "/items/{item_id}",
    response_model=MenuItemResponse,
    summary="Update menu item",
    tags=["Menu Items"]
)
async def update_item(
    item_id: UUID,
    data: MenuItemUpdate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """
    Update a menu item.
    
    **Requires authentication** and restaurant ownership.
    
    Only provided fields will be updated (partial update).
    
    **Example** - Update just price:
```json
    {
      "base_price": 250
    }
```
    
    **Example** - Update multiple fields:
```json
    {
      "name": "Chicken Biryani (Special)",
      "base_price": 280,
      "is_bestseller": true
    }
```
    """
    item = await update_menu_item(item_id, data, current_user, db)
    
    if not item:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Item not found or you don't have permission"
        )
    
    return item


@router.delete(
    "/items/{item_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Delete menu item",
    tags=["Menu Items"]
)
async def delete_item(
    item_id: UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """
    Delete a menu item.
    
    **Requires authentication** and restaurant ownership.
    
    **Warning**: This action cannot be undone.
    """
    success = await delete_menu_item(item_id, current_user, db)
    
    if not success:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Item not found or you don't have permission"
        )
    
    return None


@router.put(
    "/items/{item_id}/toggle-availability",
    response_model=ToggleAvailabilityResponse,
    summary="Toggle item availability",
    tags=["Menu Items"]
)
async def toggle_availability(
    item_id: UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """
    Toggle menu item availability.
    
    **Requires authentication** and restaurant ownership.
    
    This is the **most common action** - designed for ONE tap toggle.
    
    - If item is available → becomes unavailable
    - If item is unavailable → becomes available
    
    **Use case**: Quickly mark items as "out of stock" during service.
    """
    item = await toggle_item_availability(item_id, current_user, db)
    
    if not item:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Item not found or you don't have permission"
        )
    
    status_text = "available" if item.is_available else "unavailable"
    
    return ToggleAvailabilityResponse(
        id=item.id,
        is_available=item.is_available,
        message=f"{item.name} is now {status_text}"
    )


@router.post(
    "/items/{item_id}/duplicate",
    response_model=DuplicateItemResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Duplicate menu item",
    tags=["Menu Items"]
)
async def duplicate_item(
    item_id: UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """
    Duplicate a menu item.
    
    **Requires authentication** and restaurant ownership.
    
    Creates a copy of the item with "(Copy)" appended to the name.
    
    **Use case**: Quickly create similar items (e.g., "Chicken Biryani" → "Mutton Biryani").
    
    **What gets copied:**
    - Name (with " (Copy)" suffix)
    - Description
    - Category
    - Price/Variants/Addons
    - Type (veg/non-veg/egg)
    - Spice level
    
    **What's reset:**
    - `is_available`: Set to `true`
    - `is_bestseller`: Set to `false`
    """
    duplicate = await duplicate_menu_item(item_id, current_user, db)
    
    if not duplicate:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Item not found or you don't have permission"
        )
    
    return DuplicateItemResponse(
        item=duplicate,
        message=f"Created copy: {duplicate.name}"
    )