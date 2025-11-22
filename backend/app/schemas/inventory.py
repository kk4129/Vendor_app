"""
Inventory Schemas for ShopInStreet Backend
Pydantic models for request/response validation
"""
from pydantic import BaseModel, Field, field_validator
from typing import Optional, List
from datetime import date, datetime
from decimal import Decimal
import uuid


# ============================================
# VENDOR SCHEMAS
# ============================================

class VendorBase(BaseModel):
    """Base vendor schema"""
    name: str = Field(..., min_length=1, max_length=255)
    contact_person: Optional[str] = Field(None, max_length=255)
    phone: Optional[str] = Field(None, max_length=15)
    email: Optional[str] = Field(None, max_length=255)
    address: Optional[str] = None


class VendorCreate(VendorBase):
    """Schema for creating a vendor"""
    restaurant_id: uuid.UUID


class VendorUpdate(BaseModel):
    """Schema for updating a vendor"""
    name: Optional[str] = Field(None, min_length=1, max_length=255)
    contact_person: Optional[str] = None
    phone: Optional[str] = None
    email: Optional[str] = None
    address: Optional[str] = None


class VendorResponse(VendorBase):
    """Schema for vendor response"""
    id: uuid.UUID
    restaurant_id: uuid.UUID
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True


# ============================================
# INVENTORY ITEM SCHEMAS
# ============================================

class InventoryItemBase(BaseModel):
    """Base inventory item schema"""
    item_name: str = Field(..., min_length=1, max_length=255)
    primary_vendor: Optional[str] = Field(None, max_length=255)
    category: Optional[str] = Field(None, max_length=100)
    location: Optional[str] = Field(None, max_length=100)
    
    # Stock
    on_hand_quantity: Decimal = Field(default=0, ge=0)
    low_stock_alert: Optional[Decimal] = Field(None, ge=0)
    
    # Costing
    cost_per_unit: Optional[Decimal] = Field(None, ge=0)
    average_cost: Optional[Decimal] = Field(None, ge=0)
    
    # Units
    purchase_unit: Optional[str] = Field(None, max_length=50)
    sales_unit: Optional[str] = Field(None, max_length=50)
    conversion_factor: Optional[Decimal] = Field(None, ge=0)
    
    # Additional
    sku: Optional[str] = Field(None, max_length=100)
    bin_number: Optional[str] = Field(None, max_length=50)
    serial_number: Optional[str] = Field(None, max_length=100)
    expiry_date: Optional[date] = None


class InventoryItemCreate(InventoryItemBase):
    """Schema for creating an inventory item"""
    restaurant_id: uuid.UUID


class InventoryItemUpdate(BaseModel):
    """Schema for updating an inventory item"""
    item_name: Optional[str] = None
    primary_vendor: Optional[str] = None
    category: Optional[str] = None
    location: Optional[str] = None
    on_hand_quantity: Optional[Decimal] = None
    low_stock_alert: Optional[Decimal] = None
    cost_per_unit: Optional[Decimal] = None
    average_cost: Optional[Decimal] = None
    purchase_unit: Optional[str] = None
    sales_unit: Optional[str] = None
    conversion_factor: Optional[Decimal] = None
    sku: Optional[str] = None
    bin_number: Optional[str] = None
    serial_number: Optional[str] = None
    expiry_date: Optional[date] = None


class InventoryItemResponse(InventoryItemBase):
    """Schema for inventory item response"""
    id: uuid.UUID
    restaurant_id: uuid.UUID
    total_value: float
    is_low_stock: bool
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True


# ============================================
# STOCK ADJUSTMENT SCHEMAS
# ============================================

class StockAdjustment(BaseModel):
    """Schema for adjusting stock"""
    adjustment_type: str = Field(..., pattern="^(add|remove|set)$")
    quantity: Decimal = Field(..., gt=0)
    reason: Optional[str] = Field(None, max_length=255)
    notes: Optional[str] = None

    @field_validator('adjustment_type')
    @classmethod
    def validate_adjustment_type(cls, v):
        allowed = ['add', 'remove', 'set']
        if v not in allowed:
            raise ValueError(f"adjustment_type must be one of {allowed}")
        return v


# ============================================
# WASTE LOG SCHEMAS
# ============================================

class WasteLogBase(BaseModel):
    """Base waste log schema"""
    inventory_item_id: Optional[uuid.UUID] = None
    quantity: Decimal = Field(..., gt=0)
    waste_value: Decimal = Field(..., ge=0)
    reason: Optional[str] = Field(None, max_length=100)
    notes: Optional[str] = None


class WasteLogCreate(WasteLogBase):
    """Schema for creating a waste log"""
    restaurant_id: uuid.UUID


class WasteLogResponse(WasteLogBase):
    """Schema for waste log response"""
    id: uuid.UUID
    restaurant_id: uuid.UUID
    logged_at: datetime

    class Config:
        from_attributes = True


# ============================================
# RECIPE SCHEMAS
# ============================================

class RecipeBase(BaseModel):
    """Base recipe schema"""
    inventory_item_id: uuid.UUID
    quantity_per_serving: Decimal = Field(..., gt=0)
    unit: str = Field(..., min_length=1, max_length=50)


class RecipeCreate(RecipeBase):
    """Schema for creating a recipe"""
    menu_item_id: uuid.UUID


class RecipeUpdate(BaseModel):
    """Schema for updating a recipe"""
    quantity_per_serving: Optional[Decimal] = Field(None, gt=0)
    unit: Optional[str] = None


class RecipeResponse(RecipeBase):
    """Schema for recipe response"""
    id: uuid.UUID
    menu_item_id: uuid.UUID
    created_at: datetime

    class Config:
        from_attributes = True


# ============================================
# INVENTORY DASHBOARD SCHEMAS
# ============================================

class InventoryAlert(BaseModel):
    """Schema for inventory alerts"""
    alert_type: str  # 'low_stock', 'expiring_soon', 'expired'
    item_id: uuid.UUID
    item_name: str
    message: str
    severity: str  # 'high', 'medium', 'low'


class InventoryDashboardResponse(BaseModel):
    """Schema for inventory dashboard data"""
    total_inventory_value: Decimal
    low_stock_count: int
    expiring_soon_count: int
    pending_transfers: int
    waste_today: Decimal
    waste_yesterday: Decimal
    alerts: List[InventoryAlert]


# ============================================
# BULK OPERATIONS
# ============================================

class BulkInventoryCreate(BaseModel):
    """Schema for bulk creating inventory items"""
    items: List[InventoryItemCreate]


class BulkInventoryResponse(BaseModel):
    """Schema for bulk operation response"""
    success_count: int
    error_count: int
    errors: List[str] = []