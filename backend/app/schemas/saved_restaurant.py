"""
Saved Restaurant Schemas.

Pydantic models for saved restaurants API requests/responses.
"""

from pydantic import BaseModel, Field
from typing import Optional, List
from uuid import UUID
from datetime import datetime


# ============================================
# REQUEST SCHEMAS
# ============================================

class SaveRestaurantRequest(BaseModel):
    """Request to save/unsave a restaurant."""
    restaurant_id: UUID = Field(..., description="Restaurant UUID to save")


class ToggleSaveRequest(BaseModel):
    """Request to toggle save status."""
    restaurant_id: UUID = Field(..., description="Restaurant UUID")


# ============================================
# RESPONSE SCHEMAS
# ============================================

class RestaurantInfo(BaseModel):
    """Restaurant info for saved list."""
    id: UUID
    name: str
    slug: Optional[str] = None
    address: str
    city: str
    cuisine_types: Optional[List[str]] = []
    logo_url: Optional[str] = None
    cover_image_url: Optional[str] = None
    rating: Optional[float] = None
    is_active: bool = True
    is_open: bool = True
    
    class Config:
        from_attributes = True


class SavedRestaurantResponse(BaseModel):
    """Response for a single saved restaurant."""
    id: UUID
    user_id: UUID
    restaurant_id: UUID
    restaurant: RestaurantInfo
    is_saved: bool
    saved_at: datetime = Field(..., alias="created_at")
    
    class Config:
        from_attributes = True
        populate_by_name = True


class SavedRestaurantsListResponse(BaseModel):
    """Response for list of saved restaurants."""
    saved_restaurants: List[SavedRestaurantResponse]
    total: int
    

class SaveToggleResponse(BaseModel):
    """Response for save/unsave action."""
    message: str
    restaurant_id: UUID
    is_saved: bool


class SaveStatusResponse(BaseModel):
    """Response for checking save status."""
    restaurant_id: UUID
    is_saved: bool


class BulkSaveStatusResponse(BaseModel):
    """Response for checking multiple restaurants' save status."""
    statuses: dict  # {restaurant_id: is_saved}