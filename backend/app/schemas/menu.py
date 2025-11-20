"""
Menu schemas (request/response models).
"""

from typing import Optional, List
from datetime import datetime
from pydantic import BaseModel, Field
from uuid import UUID


# Category Schemas
class MenuCategoryCreate(BaseModel):
    """Request body for creating category."""
    restaurant_id: UUID
    name: str = Field(..., min_length=1, max_length=255)
    display_order: Optional[int] = 0


class MenuCategoryResponse(BaseModel):
    """Response model for category."""
    id: UUID
    restaurant_id: UUID
    name: str
    display_order: int
    is_active: bool
    created_at: datetime
    
    class Config:
        from_attributes = True


# Menu Item Schemas
class VariantModel(BaseModel):
    """Variant model (e.g., Half/Full)."""
    name: str
    price: float


class AddonModel(BaseModel):
    """Add-on model (e.g., Extra Cheese)."""
    name: str
    price: float


class MenuItemCreate(BaseModel):
    """Request body for creating menu item."""
    restaurant_id: UUID
    category_id: Optional[UUID] = None
    name: str = Field(..., min_length=1, max_length=255)
    description: Optional[str] = None
    image_url: Optional[str] = None
    base_price: Optional[float] = None
    type: Optional[str] = Field(None, description="veg, non_veg, egg")
    spice_level: Optional[int] = Field(None, ge=1, le=5)
    variants: Optional[List[VariantModel]] = None
    addons: Optional[List[AddonModel]] = None
    is_available: Optional[bool] = True
    is_bestseller: Optional[bool] = False


class MenuItemUpdate(BaseModel):
    """Request body for updating menu item."""
    name: Optional[str] = Field(None, min_length=1, max_length=255)
    description: Optional[str] = None
    image_url: Optional[str] = None
    base_price: Optional[float] = None
    type: Optional[str] = None
    spice_level: Optional[int] = Field(None, ge=1, le=5)
    variants: Optional[List[VariantModel]] = None
    addons: Optional[List[AddonModel]] = None
    is_available: Optional[bool] = None
    is_bestseller: Optional[bool] = None
    category_id: Optional[UUID] = None


class MenuItemResponse(BaseModel):
    """Response model for menu item."""
    id: UUID
    restaurant_id: UUID
    category_id: Optional[UUID]
    name: str
    description: Optional[str]
    image_url: Optional[str]
    base_price: Optional[float]
    type: Optional[str]
    spice_level: Optional[int]
    variants: Optional[List[dict]]
    addons: Optional[List[dict]]
    is_available: bool
    is_bestseller: bool
    display_order: int
    created_at: datetime
    updated_at: datetime
    
    class Config:
        from_attributes = True