"""
Saved Restaurants API Endpoints.

Handles:
- Save/unsave a restaurant
- Get user's saved restaurants
- Check if restaurant is saved
- Toggle save status
"""

from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, delete
from sqlalchemy.orm import selectinload
from typing import List, Optional
from uuid import UUID
import logging

from app.db.session import get_db
from app.core.dependencies import get_current_user
from app.models.user import User
from app.models.restaurant import Restaurant
from app.models.saved_restaurant import SavedRestaurant
from app.schemas.saved_restaurant import (
    SaveRestaurantRequest,
    ToggleSaveRequest,
    SavedRestaurantResponse,
    SavedRestaurantsListResponse,
    SaveToggleResponse,
    SaveStatusResponse,
    BulkSaveStatusResponse,
    RestaurantInfo,
)

logger = logging.getLogger(__name__)

router = APIRouter(
    prefix="/saved",
    tags=["Saved Restaurants"],
    responses={
        401: {"description": "Unauthorized"},
        404: {"description": "Not found"},
    }
)


# ============================================
# GET SAVED RESTAURANTS
# ============================================

@router.get(
    "/",
    response_model=SavedRestaurantsListResponse,
    summary="Get saved restaurants",
    description="Get all restaurants saved by the current user."
)
async def get_saved_restaurants(
    limit: int = Query(default=50, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """
    Get all saved restaurants for current user.
    
    Returns only restaurants where is_saved=True.
    """
    # Query saved restaurants with restaurant details
    stmt = (
        select(SavedRestaurant)
        .options(selectinload(SavedRestaurant.restaurant))
        .where(
            SavedRestaurant.user_id == current_user.id,
            SavedRestaurant.is_saved == True
        )
        .order_by(SavedRestaurant.created_at.desc())
        .offset(offset)
        .limit(limit)
    )
    
    result = await db.execute(stmt)
    saved_items = result.scalars().all()
    
    # Count total
    count_stmt = (
        select(SavedRestaurant)
        .where(
            SavedRestaurant.user_id == current_user.id,
            SavedRestaurant.is_saved == True
        )
    )
    count_result = await db.execute(count_stmt)
    total = len(count_result.scalars().all())
    
    # Build response
    saved_restaurants = []
    for item in saved_items:
        if item.restaurant:  # Only include if restaurant exists
            saved_restaurants.append(
                SavedRestaurantResponse(
                    id=item.id,
                    user_id=item.user_id,
                    restaurant_id=item.restaurant_id,
                    restaurant=RestaurantInfo(
                        id=item.restaurant.id,
                        name=item.restaurant.name,
                        slug=item.restaurant.slug,
                        address=item.restaurant.address,
                        city=item.restaurant.city,
                        cuisine_types=item.restaurant.cuisine_types or [],
                        logo_url=item.restaurant.logo_url,
                        cover_image_url=getattr(item.restaurant, 'cover_image_url', None) or getattr(item.restaurant, 'banner_url', None),
                        rating=getattr(item.restaurant, 'rating', None),
                        is_active=item.restaurant.is_active,
                        is_open=getattr(item.restaurant, 'is_open', True),
                    ),
                    is_saved=item.is_saved,
                    created_at=item.created_at,
                )
            )
    
    return SavedRestaurantsListResponse(
        saved_restaurants=saved_restaurants,
        total=total
    )


# ============================================
# SAVE RESTAURANT
# ============================================

@router.post(
    "/",
    response_model=SaveToggleResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Save a restaurant",
    description="Add a restaurant to user's saved list."
)
async def save_restaurant(
    request: SaveRestaurantRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """
    Save a restaurant to user's favorites.
    
    If already saved, returns current status without error.
    """
    # Check if restaurant exists
    restaurant_stmt = select(Restaurant).where(Restaurant.id == request.restaurant_id)
    restaurant_result = await db.execute(restaurant_stmt)
    restaurant = restaurant_result.scalar_one_or_none()
    
    if not restaurant:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Restaurant not found"
        )
    
    # Check if already saved
    existing_stmt = select(SavedRestaurant).where(
        SavedRestaurant.user_id == current_user.id,
        SavedRestaurant.restaurant_id == request.restaurant_id
    )
    existing_result = await db.execute(existing_stmt)
    existing = existing_result.scalar_one_or_none()
    
    if existing:
        if existing.is_saved:
            # Already saved
            return SaveToggleResponse(
                message="Restaurant already saved",
                restaurant_id=request.restaurant_id,
                is_saved=True
            )
        else:
            # Was unsaved, re-save it
            existing.is_saved = True
            await db.commit()
            
            logger.info(f"User {current_user.id} re-saved restaurant {request.restaurant_id}")
            
            return SaveToggleResponse(
                message="Restaurant saved successfully",
                restaurant_id=request.restaurant_id,
                is_saved=True
            )
    
    # Create new saved entry
    saved_restaurant = SavedRestaurant(
        user_id=current_user.id,
        restaurant_id=request.restaurant_id,
        is_saved=True
    )
    db.add(saved_restaurant)
    await db.commit()
    
    logger.info(f"User {current_user.id} saved restaurant {request.restaurant_id}")
    
    return SaveToggleResponse(
        message="Restaurant saved successfully",
        restaurant_id=request.restaurant_id,
        is_saved=True
    )


# ============================================
# UNSAVE RESTAURANT
# ============================================

@router.delete(
    "/{restaurant_id}",
    response_model=SaveToggleResponse,
    summary="Unsave a restaurant",
    description="Remove a restaurant from user's saved list."
)
async def unsave_restaurant(
    restaurant_id: UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """
    Remove a restaurant from user's saved list.
    
    Sets is_saved=False rather than deleting the record.
    """
    # Find saved entry
    stmt = select(SavedRestaurant).where(
        SavedRestaurant.user_id == current_user.id,
        SavedRestaurant.restaurant_id == restaurant_id
    )
    result = await db.execute(stmt)
    saved = result.scalar_one_or_none()
    
    if not saved:
        # Not saved, return success anyway (idempotent)
        return SaveToggleResponse(
            message="Restaurant was not saved",
            restaurant_id=restaurant_id,
            is_saved=False
        )
    
    # Update to unsaved
    saved.is_saved = False
    await db.commit()
    
    logger.info(f"User {current_user.id} unsaved restaurant {restaurant_id}")
    
    return SaveToggleResponse(
        message="Restaurant removed from saved",
        restaurant_id=restaurant_id,
        is_saved=False
    )


# ============================================
# TOGGLE SAVE STATUS
# ============================================

@router.post(
    "/toggle",
    response_model=SaveToggleResponse,
    summary="Toggle save status",
    description="Toggle a restaurant's saved status (save if unsaved, unsave if saved)."
)
async def toggle_save(
    request: ToggleSaveRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """
    Toggle save status for a restaurant.
    
    - If saved → unsave
    - If not saved → save
    """
    # Check if restaurant exists
    restaurant_stmt = select(Restaurant).where(Restaurant.id == request.restaurant_id)
    restaurant_result = await db.execute(restaurant_stmt)
    restaurant = restaurant_result.scalar_one_or_none()
    
    if not restaurant:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Restaurant not found"
        )
    
    # Check existing save status
    existing_stmt = select(SavedRestaurant).where(
        SavedRestaurant.user_id == current_user.id,
        SavedRestaurant.restaurant_id == request.restaurant_id
    )
    existing_result = await db.execute(existing_stmt)
    existing = existing_result.scalar_one_or_none()
    
    if existing:
        # Toggle the status
        existing.is_saved = not existing.is_saved
        new_status = existing.is_saved
        await db.commit()
        
        action = "saved" if new_status else "removed from saved"
        logger.info(f"User {current_user.id} toggled restaurant {request.restaurant_id} to {action}")
        
        return SaveToggleResponse(
            message=f"Restaurant {action}",
            restaurant_id=request.restaurant_id,
            is_saved=new_status
        )
    else:
        # Create new saved entry
        saved_restaurant = SavedRestaurant(
            user_id=current_user.id,
            restaurant_id=request.restaurant_id,
            is_saved=True
        )
        db.add(saved_restaurant)
        await db.commit()
        
        logger.info(f"User {current_user.id} saved restaurant {request.restaurant_id}")
        
        return SaveToggleResponse(
            message="Restaurant saved",
            restaurant_id=request.restaurant_id,
            is_saved=True
        )


# ============================================
# CHECK SAVE STATUS
# ============================================

@router.get(
    "/status/{restaurant_id}",
    response_model=SaveStatusResponse,
    summary="Check if restaurant is saved",
    description="Check if a specific restaurant is saved by the current user."
)
async def check_save_status(
    restaurant_id: UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """
    Check if a restaurant is saved by current user.
    """
    stmt = select(SavedRestaurant).where(
        SavedRestaurant.user_id == current_user.id,
        SavedRestaurant.restaurant_id == restaurant_id
    )
    result = await db.execute(stmt)
    saved = result.scalar_one_or_none()
    
    is_saved = saved.is_saved if saved else False
    
    return SaveStatusResponse(
        restaurant_id=restaurant_id,
        is_saved=is_saved
    )


# ============================================
# BULK CHECK SAVE STATUS
# ============================================

@router.post(
    "/status/bulk",
    response_model=BulkSaveStatusResponse,
    summary="Check save status for multiple restaurants",
    description="Check save status for multiple restaurants at once."
)
async def bulk_check_save_status(
    restaurant_ids: List[UUID],
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """
    Check save status for multiple restaurants.
    
    Useful for displaying save status on restaurant list/grid.
    """
    if len(restaurant_ids) > 50:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Maximum 50 restaurants per request"
        )
    
    stmt = select(SavedRestaurant).where(
        SavedRestaurant.user_id == current_user.id,
        SavedRestaurant.restaurant_id.in_(restaurant_ids)
    )
    result = await db.execute(stmt)
    saved_items = result.scalars().all()
    
    # Build status dict
    statuses = {str(rid): False for rid in restaurant_ids}
    for item in saved_items:
        statuses[str(item.restaurant_id)] = item.is_saved
    
    return BulkSaveStatusResponse(statuses=statuses)