"""
Restaurant schemas (request/response models).
"""

from typing import Optional, List
from datetime import datetime
from pydantic import BaseModel, Field
from uuid import UUID


# ============================================
# REQUEST SCHEMAS
# ============================================

class RestaurantCreate(BaseModel):
    """Request body for creating restaurant."""
    vendor_id: UUID = Field(..., description="Vendor/Owner ID")
    name: str = Field(..., min_length=1, max_length=255)
    description: Optional[str] = None
    phone: str = Field(..., description="Restaurant phone number")
    email: Optional[str] = None
    address: str = Field(..., min_length=1)
    city: str = Field(..., min_length=1, max_length=100)
    state: str = Field(..., min_length=1, max_length=100)
    pincode: str = Field(..., min_length=6, max_length=10)
    latitude: Optional[str] = None
    longitude: Optional[str] = None
    cuisine_types: Optional[List[str]] = None
    gstin: Optional[str] = Field(None, max_length=15)
    fssai_license: Optional[str] = Field(None, max_length=14)
    pan: Optional[str] = Field(None, max_length=10)


class RestaurantUpdate(BaseModel):
    """Request body for updating restaurant."""
    name: Optional[str] = Field(None, min_length=1, max_length=255)
    description: Optional[str] = None
    phone: Optional[str] = None
    email: Optional[str] = None
    address: Optional[str] = None
    city: Optional[str] = None
    state: Optional[str] = None
    pincode: Optional[str] = None
    latitude: Optional[str] = None
    longitude: Optional[str] = None
    cuisine_types: Optional[List[str]] = None
    logo_url: Optional[str] = None
    banner_url: Optional[str] = None
    operating_hours: Optional[dict] = None
    is_active: Optional[bool] = None


class RestaurantFilters(BaseModel):
    """Query filters for restaurant list."""
    city: Optional[str] = None
    state: Optional[str] = None
    cuisine: Optional[str] = None
    search: Optional[str] = None
    active_only: bool = True


# ============================================
# RESPONSE SCHEMAS
# ============================================

class RestaurantResponse(BaseModel):
    """Response model for a single restaurant."""
    id: UUID
    owner_id: UUID
    name: str
    slug: Optional[str] = None
    description: Optional[str] = None
    phone: str
    email: Optional[str] = None
    address: str
    city: str
    state: str
    pincode: str
    latitude: Optional[str] = None
    longitude: Optional[str] = None
    cuisine_types: Optional[List[str]] = None
    logo_url: Optional[str] = None
    banner_url: Optional[str] = None
    operating_hours: Optional[dict] = None
    gstin: Optional[str] = None
    fssai_license: Optional[str] = None
    pan: Optional[str] = None
    is_active: bool
    subscription_plan: str
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True


class RestaurantListResponse(BaseModel):
    """
    Paginated response for restaurant list.
    
    Includes metadata for pagination handling on frontend.
    """
    restaurants: List[RestaurantResponse]
    total: int = Field(..., description="Total count of restaurants matching filters")
    limit: int = Field(..., description="Number of restaurants requested")
    offset: int = Field(..., description="Number of restaurants skipped")
    has_more: bool = Field(..., description="Whether more restaurants exist beyond current page")


class RestaurantBriefResponse(BaseModel):
    """
    Minimal restaurant info for lists/cards.
    
    Use this for displaying restaurant cards to reduce payload size.
    """
    id: UUID
    name: str
    slug: Optional[str] = None
    description: Optional[str] = None
    city: str
    cuisine_types: Optional[List[str]] = None
    logo_url: Optional[str] = None
    banner_url: Optional[str] = None
    is_active: bool

    class Config:
        from_attributes = True


class RestaurantBriefListResponse(BaseModel):
    """Paginated response with brief restaurant info."""
    restaurants: List[RestaurantBriefResponse]
    total: int
    limit: int
    offset: int
    has_more: bool


# ============================================
# HELPER SCHEMAS
# ============================================

class CityCount(BaseModel):
    """City with restaurant count."""
    name: str
    count: int


class CuisineCount(BaseModel):
    """Cuisine type with restaurant count."""
    name: str
    count: int


class CitiesResponse(BaseModel):
    """Response for available cities endpoint."""
    cities: List[CityCount]


class CuisinesResponse(BaseModel):
    """Response for available cuisines endpoint."""
    cuisines: List[CuisineCount]


class NearbyRestaurantResponse(RestaurantResponse):
    """Restaurant response with distance information."""
    distance_km: float = Field(..., description="Distance from search point in kilometers")


class NearbyRestaurantsResponse(BaseModel):
    """Response for nearby restaurants search."""
    restaurants: List[NearbyRestaurantResponse]
    center: dict = Field(..., description="Search center coordinates")
    radius_km: float = Field(..., description="Search radius in kilometers")