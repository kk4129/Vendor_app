"""
Order models.
Orders and order items.
"""

from sqlalchemy import Column, String, Text, Integer, Numeric, JSON, ForeignKey, DateTime
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import relationship

from app.db.base import BaseModel


class Order(BaseModel):
    """
    Order model.
    Represents a customer order.
    """
    
    __tablename__ = "orders"
    
    # Restaurant reference
    restaurant_id = Column(
        UUID(as_uuid=True),
        ForeignKey("restaurants.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    
    # ============================================
    # TWO TYPES OF CUSTOMER REFERENCES
    # ============================================
    
    # 1. Auth customer (User) - for loyalty points, login
    customer_id = Column(
        UUID(as_uuid=True),
        ForeignKey("users.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
        comment="Links to authenticated user for loyalty"
    )
    
    # 2. Restaurant-specific customer record - for restaurant analytics
    customer_record_id = Column(
        UUID(as_uuid=True),
        ForeignKey("customers.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
        comment="Links to restaurant-specific customer record"
    )
    
    # Order details
    order_number = Column(String(50), unique=True, index=True)
    order_type = Column(String(20), nullable=False, comment="dine_in, takeaway, delivery")
    order_source = Column(String(20), default="pos", comment="pos, website, app")
    
    # Guest customer details (when no customer_id)
    customer_name = Column(String(255), nullable=True)
    customer_phone = Column(String(15), nullable=True)
    delivery_address = Column(Text, nullable=True)
    
    # ============================================
    # TABLE REFERENCE - FIXED
    # ============================================
    table_id = Column(
        UUID(as_uuid=True),
        ForeignKey("tables.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
        comment="Links to table for dine-in orders"
    )
    table_number = Column(String(20), nullable=True, comment="Table name like T1, P1")
    
    # Status
    status = Column(
        String(50),
        default="pending",
        nullable=False,
        index=True,
        comment="pending, accepted, preparing, ready, completed, cancelled"
    )
    
    # Pricing
    subtotal = Column(Numeric(10, 2), nullable=False)
    discount_amount = Column(Numeric(10, 2), default=0.00)
    delivery_charges = Column(Numeric(10, 2), default=0.00)
    tax_amount = Column(Numeric(10, 2), default=0.00)
    total_amount = Column(Numeric(10, 2), nullable=False)
    
    # Payment
    payment_method = Column(String(50), nullable=True, comment="cash, upi, card, online")
    payment_status = Column(String(20), default="pending", comment="pending, paid, refunded")
    
    special_instructions = Column(Text, nullable=True)
    
    # Timestamps
    accepted_at = Column(DateTime, nullable=True)
    completed_at = Column(DateTime, nullable=True)
    cancelled_at = Column(DateTime, nullable=True)
    
    # ============================================
    # RELATIONSHIPS
    # ============================================
    
    # Order items
    items = relationship(
        "OrderItem",
        back_populates="order",
        cascade="all, delete-orphan",
        lazy="select"
    )
    
    # Auth customer (User) - for loyalty
    customer = relationship(
        "User",
        back_populates="orders",
        foreign_keys=[customer_id],
        lazy="select"
    )
    
    # Restaurant-specific customer record
    customer_record = relationship(
        "Customer",
        back_populates="orders",
        foreign_keys=[customer_record_id],
        lazy="select"
    )
    
    # Loyalty transaction
    loyalty_transaction = relationship(
        "LoyaltyTransaction",
        back_populates="order",
        uselist=False,
        lazy="select"
    )
    
    # Table relationship
    table = relationship(
        "Table",
        foreign_keys=[table_id],
        lazy="select"
    )
    # Payment relationship (Razorpay)
    payment = relationship(
    "Payment",
    back_populates="order",
    uselist=False,
    lazy="select"
    )
    def __repr__(self):
        return f"<Order(number={self.order_number}, total={self.total_amount})>"


class OrderItem(BaseModel):
    """
    Order item model.
    Individual items in an order.
    """
    
    __tablename__ = "order_items"
    
    order_id = Column(
        UUID(as_uuid=True),
        ForeignKey("orders.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    
    menu_item_id = Column(
        UUID(as_uuid=True),
        ForeignKey("menu_items.id", ondelete="SET NULL"),
        nullable=True,
    )
    
    item_name = Column(String(255), nullable=False)
    quantity = Column(Integer, nullable=False)
    unit_price = Column(Numeric(10, 2), nullable=False)
    total_price = Column(Numeric(10, 2), nullable=False)
    variant = Column(String(100), nullable=True, comment="Half, Full, etc.")
    customizations = Column(JSON, nullable=True, comment="Customizations and add-ons")
    
    # ============================================
    # NEW: Per-item status for kitchen workflow
    # ============================================
    status = Column(
        String(20),
        default="pending",
        nullable=False,
        index=True,
        comment="pending, accepted, preparing, ready, served, cancelled"
    )
    
    order = relationship("Order", back_populates="items")
    
    def __repr__(self):
        return f"<OrderItem(name={self.item_name}, qty={self.quantity}, status={self.status})>"