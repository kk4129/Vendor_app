"""
Order schemas (request/response models).
"""

from typing import Optional, List
from datetime import datetime
from pydantic import BaseModel, Field
from uuid import UUID


# Order Item Schemas
class OrderItemCreate(BaseModel):
    """Order item in create request."""
    menu_item_id: UUID
    item_name: str
    quantity: int = Field(..., ge=1)
    unit_price: float
    variant: Optional[str] = None
    customizations: Optional[List[str]] = None


class OrderItemResponse(BaseModel):
    """Order item response."""
    id: UUID
    menu_item_id: Optional[UUID]
    item_name: str
    quantity: int
    unit_price: float
    total_price: float
    variant: Optional[str]
    customizations: Optional[List]
    
    class Config:
        from_attributes = True


# Order Schemas
class OrderCreate(BaseModel):
    """Request body for creating order."""
    restaurant_id: UUID
    customer_id: Optional[UUID] = None  # ADDED: For loyalty integration
    order_type: str = Field(..., description="dine_in, takeaway, delivery")
    order_source: str = Field(default="pos", description="pos, website, app")
    
    # Customer info (optional for guest orders)
    customer_name: Optional[str] = None
    customer_phone: Optional[str] = None
    delivery_address: Optional[str] = None
    table_number: Optional[int] = None
    
    # Items
    items: List[OrderItemCreate] = Field(..., min_length=1)
    
    # Pricing
    subtotal: float
    discount_amount: Optional[float] = 0.00
    delivery_charges: Optional[float] = 0.00
    tax_amount: Optional[float] = 0.00
    total_amount: float
    
    # Payment
    payment_method: Optional[str] = None
    special_instructions: Optional[str] = None


class OrderStatusUpdate(BaseModel):
    """Update order status."""
    status: str = Field(
        ...,
        description="pending, accepted, preparing, ready, completed, cancelled"
    )


class OrderResponse(BaseModel):
    """Order response with items."""
    id: UUID
    restaurant_id: UUID
    customer_id: Optional[UUID]
    order_number: str
    order_type: str
    order_source: str
    customer_name: Optional[str]
    customer_phone: Optional[str]
    delivery_address: Optional[str]
    table_number: Optional[int]
    status: str
    subtotal: float
    discount_amount: float
    delivery_charges: float
    tax_amount: float
    total_amount: float
    payment_method: Optional[str]
    payment_status: str
    special_instructions: Optional[str]
    items: List[OrderItemResponse]
    created_at: datetime
    accepted_at: Optional[datetime]
    completed_at: Optional[datetime]
    
    class Config:
        from_attributes = True
