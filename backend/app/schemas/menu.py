"""
Menu schemas (request/response models).
"""

from typing import Optional, List
from datetime import datetime
from pydantic import BaseModel, Field
from uuid import UUID


# =============================================================================
# Category Schemas
# =============================================================================

class MenuCategoryCreate(BaseModel):
    """Request body for creating category."""
    restaurant_id: UUID
    name: str = Field(..., min_length=1, max_length=255)
    display_order: Optional[int] = 0


class MenuCategoryUpdate(BaseModel):
    """
    Request body for updating category.
    
    All fields are optional - only provided fields will be updated.
    This is called a "partial update" or "PATCH-style" update.
    """
    name: Optional[str] = Field(None, min_length=1, max_length=255)
    display_order: Optional[int] = None
    is_active: Optional[bool] = None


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


# =============================================================================
# Menu Item Schemas
# =============================================================================

class VariantModel(BaseModel):
    """
    Variant model (e.g., Half/Full, Small/Medium/Large).
    
    Used when an item has different sizes or portions at different prices.
    """
    name: str = Field(..., min_length=1, max_length=100)
    price: float = Field(..., ge=0, description="Price must be non-negative")


class AddonModel(BaseModel):
    """
    Add-on model (e.g., Extra Cheese, Extra Spicy).
    
    Used for optional additions that cost extra.
    """
    name: str = Field(..., min_length=1, max_length=100)
    price: float = Field(..., ge=0, description="Price must be non-negative")


class MenuItemCreate(BaseModel):
    """Request body for creating menu item."""
    restaurant_id: UUID
    category_id: Optional[UUID] = None
    name: str = Field(..., min_length=1, max_length=255)
    description: Optional[str] = Field(None, max_length=500)
    image_url: Optional[str] = None
    base_price: Optional[float] = Field(None, ge=0, description="Required if no variants")
    type: Optional[str] = Field(None, pattern="^(veg|non_veg|egg)$", description="veg, non_veg, or egg")
    spice_level: Optional[int] = Field(None, ge=1, le=5, description="1 (mild) to 5 (very hot)")
    variants: Optional[List[VariantModel]] = None
    addons: Optional[List[AddonModel]] = None
    is_available: Optional[bool] = True
    is_bestseller: Optional[bool] = False
    display_order: Optional[int] = 0


class MenuItemUpdate(BaseModel):
    """
    Request body for updating menu item.
    
    All fields are optional - only provided fields will be updated.
    """
    category_id: Optional[UUID] = None
    name: Optional[str] = Field(None, min_length=1, max_length=255)
    description: Optional[str] = Field(None, max_length=500)
    image_url: Optional[str] = None
    base_price: Optional[float] = Field(None, ge=0)
    type: Optional[str] = Field(None, pattern="^(veg|non_veg|egg)$")
    spice_level: Optional[int] = Field(None, ge=1, le=5)
    variants: Optional[List[VariantModel]] = None
    addons: Optional[List[AddonModel]] = None
    is_available: Optional[bool] = None
    is_bestseller: Optional[bool] = None
    display_order: Optional[int] = None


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


# =============================================================================
# Action Response Schemas
# =============================================================================

class ToggleAvailabilityResponse(BaseModel):
    """
    Response for toggle availability endpoint.
    
    Returns minimal data for quick UI update.
    """
    id: UUID
    is_available: bool
    message: str


class DuplicateItemResponse(BaseModel):
    """
    Response for duplicate item endpoint.
    
    Returns the newly created item.
    """
    item: MenuItemResponse
    message: str


class DeleteCategoryResponse(BaseModel):
    """
    Response for delete category endpoint.
    
    Includes count of affected items.
    """
    success: bool
    items_affected: int
    message: str