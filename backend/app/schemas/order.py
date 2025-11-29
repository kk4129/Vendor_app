"""
Order schemas (request/response models).
"""

from typing import Optional, List, Any
from datetime import datetime
from pydantic import BaseModel, Field, field_serializer
from uuid import UUID
from decimal import Decimal


class OrderItemCreate(BaseModel):
    """Order item in create request."""
    menu_item_id: Optional[UUID] = None
    item_name: str
    quantity: int = Field(..., ge=1)
    unit_price: Decimal
    total_price: Decimal
    variant: Optional[str] = None
    customizations: Optional[List[str]] = None


class OrderItemResponse(BaseModel):
    """Order item response."""
    id: UUID
    menu_item_id: Optional[UUID]
    item_name: str
    quantity: int
    unit_price: Decimal
    total_price: Decimal
    variant: Optional[str]
    customizations: Optional[Any] = None
    
    @field_serializer('unit_price', 'total_price')
    def serialize_decimal(self, value: Decimal) -> str:
        return str(value) if value else "0.00"
    
    @field_serializer('customizations')
    def serialize_customizations(self, value: Any) -> Optional[List[str]]:
        if value is None:
            return None
        if isinstance(value, list):
            return value
        return [str(value)]
    
    class Config:
        from_attributes = True


class OrderCreate(BaseModel):
    """Request body for creating order."""
    restaurant_id: UUID
    customer_id: Optional[UUID] = None
    order_type: str = Field(..., description="dine_in, takeaway, delivery")
    order_source: str = Field(default="pos", description="pos, website, app")
    
    customer_name: Optional[str] = None
    customer_phone: Optional[str] = None
    delivery_address: Optional[str] = None
    
    # ========================================
    # TABLE REFERENCE - FIXED
    # ========================================
    table_id: Optional[UUID] = None  # Links to tables.id
    table_number: Optional[str] = None  # "T1", "P1", etc.
    
    items: List[OrderItemCreate] = Field(..., min_length=1)
    
    subtotal: Decimal
    discount_amount: Decimal = Decimal("0.00")
    delivery_charges: Decimal = Decimal("0.00")
    tax_amount: Decimal = Decimal("0.00")
    total_amount: Decimal
    
    payment_method: Optional[str] = None
    special_instructions: Optional[str] = None


class OrderStatusUpdate(BaseModel):
    """Update order status."""
    status: str = Field(
        ...,
        description="pending, accepted, preparing, ready, completed, cancelled"
    )


class AddItemsToOrder(BaseModel):
    """Add items to existing order."""
    items: List[OrderItemCreate] = Field(..., min_length=1)


class OrderResponse(BaseModel):
    """Order response with items."""
    id: UUID
    restaurant_id: UUID
    customer_id: Optional[UUID]
    customer_record_id: Optional[UUID] = None
    order_number: str
    order_type: str
    order_source: str
    customer_name: Optional[str]
    customer_phone: Optional[str]
    delivery_address: Optional[str]
    
    # ========================================
    # TABLE REFERENCE - FIXED
    # ========================================
    table_id: Optional[UUID] = None  # Links to tables.id
    table_number: Optional[str] = None  # "T1", "P1", etc.
    
    status: str
    
    subtotal: Decimal
    discount_amount: Decimal
    delivery_charges: Decimal
    tax_amount: Decimal
    total_amount: Decimal
    
    payment_method: Optional[str]
    payment_status: str
    special_instructions: Optional[str]
    
    items: List[OrderItemResponse]
    
    created_at: datetime
    accepted_at: Optional[datetime] = None
    completed_at: Optional[datetime] = None
    
    @field_serializer('subtotal', 'discount_amount', 'delivery_charges', 
                      'tax_amount', 'total_amount')
    def serialize_decimal(self, value: Decimal) -> str:
        return str(value) if value else "0.00"
    
    @field_serializer('created_at', 'accepted_at', 'completed_at')
    def serialize_datetime(self, value: datetime) -> Optional[str]:
        return value.isoformat() if value else None
    
    class Config:
        from_attributes = True