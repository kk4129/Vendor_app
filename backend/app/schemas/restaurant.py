"""
Restaurant schemas (request/response models).
"""

from typing import Optional, List
from datetime import datetime
from pydantic import BaseModel, Field
from uuid import UUID


class RestaurantCreate(BaseModel):
    """Request body for creating restaurant."""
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


class RestaurantResponse(BaseModel):
    """Response model for restaurant."""
    id: UUID
    owner_id: UUID
    name: str
    slug: Optional[str]
    description: Optional[str]
    phone: str
    email: Optional[str]
    address: str
    city: str
    state: str
    pincode: str
    latitude: Optional[str]
    longitude: Optional[str]
    cuisine_types: Optional[List[str]]
    logo_url: Optional[str]
    banner_url: Optional[str]
    operating_hours: Optional[dict]
    gstin: Optional[str]
    fssai_license: Optional[str]
    pan: Optional[str]
    is_active: bool
    subscription_plan: str
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True