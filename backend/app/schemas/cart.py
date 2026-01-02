"""
Cart schemas.
Pydantic models for cart operations.
"""

from typing import Optional, List
from uuid import UUID
from decimal import Decimal
from datetime import datetime
from pydantic import BaseModel, Field, field_validator


# ============================================
# ADDON SCHEMA
# ============================================

class CartAddonSchema(BaseModel):
    """Addon item schema"""
    name: str
    price: Decimal


# ============================================
# CART ITEM SCHEMAS
# ============================================

class AddToCartRequest(BaseModel):
    """Request to add item to cart"""
    restaurant_id: UUID
    menu_item_id: UUID
    quantity: int = Field(default=1, ge=1, le=99)
    variant_name: Optional[str] = None
    variant_price: Optional[Decimal] = None
    addons: Optional[List[CartAddonSchema]] = None
    special_instructions: Optional[str] = Field(default=None, max_length=255)


class UpdateCartItemRequest(BaseModel):
    """Request to update cart item quantity"""
    quantity: int = Field(ge=0, le=99)  # 0 = remove item
    special_instructions: Optional[str] = Field(default=None, max_length=255)


class CartItemResponse(BaseModel):
    """Cart item response"""
    id: UUID
    cart_id: UUID
    menu_item_id: UUID
    item_name: str
    item_image_url: Optional[str] = None
    item_type: str
    quantity: int
    unit_price: Decimal
    total_price: Decimal
    variant_name: Optional[str] = None
    variant_price: Optional[Decimal] = None
    addons: Optional[List[CartAddonSchema]] = None
    addons_total: Decimal = Decimal("0.00")
    special_instructions: Optional[str] = None
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True


# ============================================
# CART SCHEMAS
# ============================================

class UpdateCartRequest(BaseModel):
    """Request to update cart details"""
    order_type: Optional[str] = Field(default=None, pattern="^(delivery|takeaway|dine_in)$")
    delivery_address: Optional[str] = Field(default=None, max_length=500)
    delivery_instructions: Optional[str] = Field(default=None, max_length=255)
    coupon_code: Optional[str] = Field(default=None, max_length=50)
    special_instructions: Optional[str] = Field(default=None, max_length=500)


class CartRestaurantInfo(BaseModel):
    """Restaurant info in cart response"""
    id: UUID
    name: str
    slug: Optional[str] = None
    logo_url: Optional[str] = None
    address: str
    city: str

    class Config:
        from_attributes = True


class CartResponse(BaseModel):
    """Full cart response"""
    id: UUID
    user_id: UUID
    restaurant_id: UUID
    restaurant: Optional[CartRestaurantInfo] = None
    status: str
    order_type: str
    delivery_address: Optional[str] = None
    delivery_instructions: Optional[str] = None
    subtotal: Decimal
    discount_amount: Decimal
    delivery_charges: Decimal
    tax_amount: Decimal
    total_amount: Decimal
    coupon_code: Optional[str] = None
    special_instructions: Optional[str] = None
    items: List[CartItemResponse] = []
    items_count: int = 0
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True

    @field_validator('items_count', mode='before')
    @classmethod
    def calculate_items_count(cls, v, info):
        items = info.data.get('items', [])
        if items:
            return sum(item.quantity if hasattr(item, 'quantity') else item.get('quantity', 0) for item in items)
        return 0


class CartSummaryResponse(BaseModel):
    """Brief cart summary (for header/badges)"""
    id: UUID
    restaurant_id: UUID
    restaurant_name: str
    items_count: int
    total_amount: Decimal
    status: str


class SendToCheckoutRequest(BaseModel):
    """Request to send cart to checkout"""
    order_type: str = Field(pattern="^(delivery|takeaway)$")
    delivery_address: Optional[str] = Field(default=None, max_length=500)
    delivery_instructions: Optional[str] = Field(default=None, max_length=255)
    special_instructions: Optional[str] = Field(default=None, max_length=500)


class CheckoutResponse(BaseModel):
    """Response after sending to checkout"""
    cart_id: UUID
    status: str
    order_type: str
    subtotal: Decimal
    discount_amount: Decimal
    delivery_charges: Decimal
    tax_amount: Decimal
    total_amount: Decimal
    message: str


# ============================================
# CART ACTION RESPONSES
# ============================================

class AddToCartResponse(BaseModel):
    """Response after adding to cart"""
    message: str
    cart_id: UUID
    item: CartItemResponse
    cart_items_count: int
    cart_total: Decimal


class RemoveFromCartResponse(BaseModel):
    """Response after removing from cart"""
    message: str
    cart_id: Optional[UUID] = None  # <-- FIX: Now Optional because cart may be deleted
    cart_items_count: int
    cart_total: Decimal


class ClearCartResponse(BaseModel):
    """Response after clearing cart"""
    message: str
    items_removed: int