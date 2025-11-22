"""
Modifier Schemas for ShopInStreet Backend
Pydantic models for request/response validation
"""
from pydantic import BaseModel, Field, field_validator
from typing import Optional, List
from datetime import datetime
from decimal import Decimal
import uuid


# ============================================
# MODIFIER GROUP SCHEMAS
# ============================================

class ModifierGroupBase(BaseModel):
    """Base modifier group schema"""
    name: str = Field(..., min_length=1, max_length=255)
    type: str = Field(..., pattern="^(forced|optional)$")
    min_selections: int = Field(default=0, ge=0)
    max_selections: int = Field(default=1, ge=1)
    display_order: int = Field(default=0, ge=0)

    @field_validator('type')
    @classmethod
    def validate_type(cls, v):
        allowed = ['forced', 'optional']
        if v not in allowed:
            raise ValueError(f"type must be one of {allowed}")
        return v

    @field_validator('max_selections')
    @classmethod
    def validate_max_selections(cls, v, info):
        min_sel = info.data.get('min_selections', 0)
        if v < min_sel:
            raise ValueError("max_selections must be >= min_selections")
        return v


class ModifierGroupCreate(ModifierGroupBase):
    """Schema for creating a modifier group"""
    restaurant_id: uuid.UUID


class ModifierGroupUpdate(BaseModel):
    """Schema for updating a modifier group"""
    name: Optional[str] = None
    type: Optional[str] = Field(None, pattern="^(forced|optional)$")
    min_selections: Optional[int] = Field(None, ge=0)
    max_selections: Optional[int] = Field(None, ge=1)
    display_order: Optional[int] = None


class ModifierGroupResponse(ModifierGroupBase):
    """Schema for modifier group response"""
    id: uuid.UUID
    restaurant_id: uuid.UUID
    created_at: datetime

    class Config:
        from_attributes = True


# ============================================
# MODIFIER SCHEMAS
# ============================================

class ModifierBase(BaseModel):
    """Base modifier schema"""
    name: str = Field(..., min_length=1, max_length=255)
    price: Decimal = Field(default=0.00, ge=0)
    display_order: int = Field(default=0, ge=0)
    is_available: bool = Field(default=True)


class ModifierCreate(ModifierBase):
    """Schema for creating a modifier"""
    modifier_group_id: uuid.UUID


class ModifierUpdate(BaseModel):
    """Schema for updating a modifier"""
    name: Optional[str] = None
    price: Optional[Decimal] = Field(None, ge=0)
    display_order: Optional[int] = None
    is_available: Optional[bool] = None


class ModifierResponse(ModifierBase):
    """Schema for modifier response"""
    id: uuid.UUID
    modifier_group_id: uuid.UUID
    created_at: datetime

    class Config:
        from_attributes = True


# ============================================
# MODIFIER GROUP WITH MODIFIERS (NESTED)
# ============================================

class ModifierGroupWithModifiers(ModifierGroupResponse):
    """Schema for modifier group with all its modifiers"""
    modifiers: List[ModifierResponse] = []

    class Config:
        from_attributes = True


# ============================================
# MENU ITEM MODIFIER SCHEMAS
# ============================================

class MenuItemModifierLink(BaseModel):
    """Schema for linking modifier group to menu item"""
    menu_item_id: uuid.UUID
    modifier_group_id: uuid.UUID


class MenuItemModifierResponse(BaseModel):
    """Schema for menu item modifier link response"""
    id: uuid.UUID
    menu_item_id: uuid.UUID
    modifier_group_id: uuid.UUID
    created_at: datetime

    class Config:
        from_attributes = True


# ============================================
# BULK OPERATIONS
# ============================================

class BulkModifierCreate(BaseModel):
    """Schema for bulk creating modifiers"""
    modifier_group_id: uuid.UUID
    modifiers: List[ModifierBase]


class BulkModifierGroupCreate(BaseModel):
    """Schema for creating modifier group with modifiers in one go"""
    restaurant_id: uuid.UUID
    name: str = Field(..., min_length=1, max_length=255)
    type: str = Field(..., pattern="^(forced|optional)$")
    min_selections: int = Field(default=0, ge=0)
    max_selections: int = Field(default=1, ge=1)
    display_order: int = Field(default=0, ge=0)
    modifiers: List[ModifierBase]


class BulkModifierGroupResponse(BaseModel):
    """Schema for bulk modifier group creation response"""
    modifier_group: ModifierGroupResponse
    modifiers: List[ModifierResponse]


# ============================================
# MODIFIER SELECTION (FOR ORDERS)
# ============================================

class ModifierSelection(BaseModel):
    """Schema for selected modifiers in an order"""
    modifier_group_id: uuid.UUID
    modifier_group_name: str
    selected_modifiers: List[dict] = []  # [{id, name, price}]
    total_price: Decimal = Field(default=0.00)

    class Config:
        from_attributes = True


class MenuItemWithModifiers(BaseModel):
    """Schema for menu item with available modifier groups"""
    menu_item_id: uuid.UUID
    menu_item_name: str
    base_price: Decimal
    modifier_groups: List[ModifierGroupWithModifiers] = []