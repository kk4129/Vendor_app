"""
Restaurant endpoints.
CRUD operations for restaurants.
"""

from typing import List
from uuid import UUID
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.session import get_db
from app.core.dependencies import get_current_user
from app.models.user import User
from app.schemas.restaurant import (
    RestaurantCreate,
    RestaurantUpdate,
    RestaurantResponse,
)
from app.services.restaurant_service import (
    create_restaurant,
    get_user_restaurants,
    get_restaurant_by_id,
    update_restaurant,
    delete_restaurant,
)


router = APIRouter()


@router.post("/", response_model=RestaurantResponse, status_code=status.HTTP_201_CREATED)
async def create_new_restaurant(
    data: RestaurantCreate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """
    Create a new restaurant.
    
    **Requires authentication.**
    
    - **name**: Restaurant name (required)
    - **address**: Full address (required)
    - **city**: City (required)
    - **state**: State (required)
    - **pincode**: Pincode (required)
    - **phone**: Restaurant contact number (required)
    - Other fields are optional
    """
    restaurant = await create_restaurant(data, current_user, db)
    return restaurant


@router.get("/me", response_model=List[RestaurantResponse])
async def get_my_restaurants(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """
    Get all restaurants owned by current user.
    
    **Requires authentication.**
    
    Returns list of your restaurants.
    """
    restaurants = await get_user_restaurants(current_user, db)
    return restaurants


@router.get("/{restaurant_id}", response_model=RestaurantResponse)
async def get_restaurant(
    restaurant_id: UUID,
    db: AsyncSession = Depends(get_db)
):
    """
    Get restaurant by ID.
    
    **Public endpoint** - no authentication required.
    
    - **restaurant_id**: Restaurant UUID
    """
    restaurant = await get_restaurant_by_id(restaurant_id, db)
    
    if not restaurant:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Restaurant not found"
        )
    
    return restaurant


@router.put("/{restaurant_id}", response_model=RestaurantResponse)
async def update_restaurant_endpoint(
    restaurant_id: UUID,
    data: RestaurantUpdate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """
    Update restaurant.
    
    **Requires authentication** and ownership.
    
    - **restaurant_id**: Restaurant UUID
    - Only the owner can update their restaurant
    """
    restaurant = await update_restaurant(restaurant_id, data, current_user, db)
    
    if not restaurant:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Restaurant not found or you don't have permission"
        )
    
    return restaurant


@router.delete("/{restaurant_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_restaurant_endpoint(
    restaurant_id: UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """
    Delete restaurant.
    
    **Requires authentication** and ownership.
    
    - **restaurant_id**: Restaurant UUID
    - Only the owner can delete their restaurant
    """
    success = await delete_restaurant(restaurant_id, current_user, db)
    
    if not success:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Restaurant not found or you don't have permission"
        )
    
    return None