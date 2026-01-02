"""
Payment schemas (request/response models).
For Razorpay payment integration in customer app.
"""

from typing import Optional, Any, Dict, List
from datetime import datetime
from pydantic import BaseModel, Field, field_serializer
from uuid import UUID
from decimal import Decimal


# ============================================
# CREATE PAYMENT ORDER
# ============================================

class CreatePaymentOrderRequest(BaseModel):
    """Request to create Razorpay order before payment."""
    cart_id: UUID = Field(..., description="Cart ID to create payment for")
    
    # Optional customer details for prefill
    customer_name: Optional[str] = None
    customer_email: Optional[str] = None
    customer_phone: Optional[str] = None


class CreatePaymentOrderResponse(BaseModel):
    """Response with Razorpay order details for checkout."""
    success: bool
    
    # Razorpay order details
    order_id: str = Field(..., description="Razorpay order ID")
    amount: int = Field(..., description="Amount in paise")
    amount_display: float = Field(..., description="Amount in rupees")
    currency: str = Field(default="INR")
    
    # Razorpay key for checkout
    key_id: str = Field(..., description="Razorpay Key ID for frontend")
    
    # Order info
    cart_id: str
    restaurant_name: str
    order_number: Optional[str] = None
    
    # Prefill details
    prefill: Dict[str, Optional[str]] = Field(default_factory=dict)
    
    # Notes
    notes: Dict[str, Any] = Field(default_factory=dict)


# ============================================
# VERIFY PAYMENT
# ============================================

class VerifyPaymentRequest(BaseModel):
    """Request to verify Razorpay payment after completion."""
    # Razorpay response
    razorpay_order_id: str = Field(..., description="Razorpay order ID")
    razorpay_payment_id: str = Field(..., description="Razorpay payment ID")
    razorpay_signature: str = Field(..., description="Razorpay signature")
    
    # Our references
    cart_id: UUID = Field(..., description="Cart ID")
    
    # Delivery details (for delivery orders)
    delivery_address: Optional[str] = None
    delivery_instructions: Optional[str] = None


class VerifyPaymentResponse(BaseModel):
    """Response after payment verification."""
    success: bool
    message: str
    
    # Order details (created after verification)
    order_id: Optional[str] = None
    order_number: Optional[str] = None
    
    # Payment details
    payment_id: Optional[str] = None
    amount: Optional[float] = None
    payment_method: Optional[str] = None


# ============================================
# PAYMENT FAILED
# ============================================

class PaymentFailedRequest(BaseModel):
    """Request when payment fails."""
    razorpay_order_id: str
    cart_id: UUID
    error_code: Optional[str] = None
    error_description: Optional[str] = None
    error_reason: Optional[str] = None


class PaymentFailedResponse(BaseModel):
    """Response after recording failed payment."""
    success: bool
    message: str


# ============================================
# PAYMENT STATUS
# ============================================

class PaymentStatusResponse(BaseModel):
    """Payment status check response."""
    payment_id: UUID
    order_id: UUID
    razorpay_order_id: str
    razorpay_payment_id: Optional[str]
    
    status: str
    amount: Decimal
    currency: str
    payment_method: Optional[str]
    
    signature_verified: bool
    
    created_at: datetime
    captured_at: Optional[datetime]
    
    @field_serializer('amount')
    def serialize_decimal(self, value: Decimal) -> str:
        return str(value) if value else "0.00"
    
    @field_serializer('created_at', 'captured_at')
    def serialize_datetime(self, value: datetime) -> Optional[str]:
        return value.isoformat() if value else None
    
    class Config:
        from_attributes = True


# ============================================
# PAYMENT HISTORY
# ============================================

class PaymentHistoryItem(BaseModel):
    """Single payment in history list."""
    id: UUID
    order_id: UUID
    order_number: Optional[str] = None
    
    amount: Decimal
    currency: str
    status: str
    payment_method: Optional[str]
    
    restaurant_name: Optional[str] = None
    
    created_at: datetime
    
    @field_serializer('amount')
    def serialize_decimal(self, value: Decimal) -> str:
        return str(value) if value else "0.00"
    
    @field_serializer('created_at')
    def serialize_datetime(self, value: datetime) -> Optional[str]:
        return value.isoformat() if value else None
    
    class Config:
        from_attributes = True


class PaymentHistoryResponse(BaseModel):
    """List of payments for a user."""
    payments: List[PaymentHistoryItem]
    total: int
    has_more: bool


# ============================================
# REFUND
# ============================================

class RefundRequest(BaseModel):
    """Request to initiate refund."""
    payment_id: UUID
    amount: Optional[Decimal] = None  # None = full refund
    reason: str = Field(..., min_length=5)


class RefundResponse(BaseModel):
    """Refund response."""
    success: bool
    message: str
    refund_id: Optional[str] = None
    refund_amount: Optional[Decimal] = None
    
    @field_serializer('refund_amount')
    def serialize_decimal(self, value: Decimal) -> Optional[str]:
        return str(value) if value else None