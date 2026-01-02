"""
Payment models.
Stores payment details linked to orders with Razorpay transaction IDs.
"""

from sqlalchemy import Column, String, Text, Numeric, JSON, ForeignKey, DateTime, Boolean
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import relationship

from app.db.base import BaseModel


class Payment(BaseModel):
    """
    Payment model.
    Stores payment transaction details with Razorpay integration.
    """
    
    __tablename__ = "payments"
    
    # ============================================
    # REFERENCES
    # ============================================
    
    # Order reference
    order_id = Column(
        UUID(as_uuid=True),
        ForeignKey("orders.id", ondelete="CASCADE"),
        nullable=False,
        unique=True,
        index=True,
        comment="Links to order"
    )
    
    # Restaurant reference
    restaurant_id = Column(
        UUID(as_uuid=True),
        ForeignKey("restaurants.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
        comment="Links to restaurant"
    )
    
    # Customer reference (authenticated user)
    user_id = Column(
        UUID(as_uuid=True),
        ForeignKey("users.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
        comment="Links to authenticated user"
    )
    
    # ============================================
    # RAZORPAY TRANSACTION DETAILS
    # ============================================
    
    # Razorpay Order (created before payment)
    razorpay_order_id = Column(
        String(100),
        nullable=False,
        unique=True,
        index=True,
        comment="Razorpay order ID (order_xxxxxxxxxx)"
    )
    
    # Razorpay Payment (after successful payment)
    razorpay_payment_id = Column(
        String(100),
        nullable=True,
        unique=True,
        index=True,
        comment="Razorpay payment ID (pay_xxxxxxxxxx)"
    )
    
    # Razorpay Signature (for verification)
    razorpay_signature = Column(
        String(255),
        nullable=True,
        comment="Razorpay signature for verification"
    )
    
    # ============================================
    # PAYMENT DETAILS
    # ============================================
    
    # Amount in smallest currency unit (paise for INR)
    amount = Column(
        Numeric(12, 2),
        nullable=False,
        comment="Amount in paise (e.g., 10000 = ₹100)"
    )
    
    # Amount in display format (rupees)
    amount_display = Column(
        Numeric(10, 2),
        nullable=False,
        comment="Amount in rupees for display"
    )
    
    # Currency
    currency = Column(
        String(10),
        default="INR",
        nullable=False,
        comment="Currency code (INR, USD, etc.)"
    )
    
    # Payment method used
    payment_method = Column(
        String(50),
        nullable=True,
        comment="Payment method: upi, card, netbanking, wallet"
    )
    
    # Payment method details (card last 4, UPI ID, bank name, etc.)
    payment_method_details = Column(
        JSON,
        nullable=True,
        comment="Additional payment method details"
    )
    
    # ============================================
    # STATUS
    # ============================================
    
    # Payment status
    status = Column(
        String(30),
        default="created",
        nullable=False,
        index=True,
        comment="created, authorized, captured, failed, refunded"
    )
    
    # Signature verified
    signature_verified = Column(
        Boolean,
        default=False,
        nullable=False,
        comment="Whether Razorpay signature is verified"
    )
    
    # Error details (if payment failed)
    error_code = Column(
        String(50),
        nullable=True,
        comment="Razorpay error code if payment failed"
    )
    
    error_description = Column(
        Text,
        nullable=True,
        comment="Razorpay error description if payment failed"
    )
    
    error_reason = Column(
        String(100),
        nullable=True,
        comment="Razorpay error reason"
    )
    
    # ============================================
    # ADDITIONAL INFO
    # ============================================
    
    # Receipt (for tracking)
    receipt = Column(
        String(100),
        nullable=True,
        comment="Receipt ID for tracking"
    )
    
    # Notes (additional metadata)
    notes = Column(
        JSON,
        nullable=True,
        comment="Additional notes/metadata"
    )
    
    # Customer details at payment time
    customer_name = Column(String(255), nullable=True)
    customer_email = Column(String(255), nullable=True)
    customer_phone = Column(String(20), nullable=True)
    
    # ============================================
    # TIMESTAMPS
    # ============================================
    
    authorized_at = Column(DateTime, nullable=True)
    captured_at = Column(DateTime, nullable=True)
    failed_at = Column(DateTime, nullable=True)
    refunded_at = Column(DateTime, nullable=True)
    
    # ============================================
    # REFUND DETAILS (if applicable)
    # ============================================
    
    refund_id = Column(
        String(100),
        nullable=True,
        comment="Razorpay refund ID if refunded"
    )
    
    refund_amount = Column(
        Numeric(10, 2),
        nullable=True,
        comment="Refund amount in rupees"
    )
    
    refund_reason = Column(
        Text,
        nullable=True,
        comment="Reason for refund"
    )
    
    # ============================================
    # RELATIONSHIPS
    # ============================================
    
    # Order relationship
    order = relationship(
        "Order",
        back_populates="payment",
        uselist=False,
        lazy="select"
    )
    
    # Restaurant relationship
    restaurant = relationship(
        "Restaurant",
        foreign_keys=[restaurant_id],
        lazy="select"
    )
    
    # User relationship
    user = relationship(
        "User",
        foreign_keys=[user_id],
        lazy="select"
    )
    
    def __repr__(self):
        return f"<Payment(order_id={self.order_id}, amount={self.amount_display}, status={self.status})>"