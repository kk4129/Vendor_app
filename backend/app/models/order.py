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
    
    # Customer reference (optional - can be guest order)
    customer_id = Column(
        UUID(as_uuid=True),
        ForeignKey("users.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    
    # Order number (human-readable)
    order_number = Column(String(50), unique=True, index=True)
    
    # Order type
    order_type = Column(
        String(20),
        nullable=False,
        comment="dine_in, takeaway, delivery"
    )
    
    # Order source
    order_source = Column(
        String(20),
        default="pos",
        comment="pos, website, app"
    )
    
    # Customer details (for guest orders)
    customer_name = Column(String(255), nullable=True)
    customer_phone = Column(String(15), nullable=True)
    delivery_address = Column(Text, nullable=True)
    
    # Table number (for dine-in)
    table_number = Column(Integer, nullable=True)
    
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
    payment_method = Column(
        String(50),
        nullable=True,
        comment="cash, upi, card, online"
    )
    payment_status = Column(
        String(20),
        default="pending",
        comment="pending, paid, refunded"
    )
    
    # Special instructions
    special_instructions = Column(Text, nullable=True)
    
    # Timestamps
    accepted_at = Column(DateTime, nullable=True)
    completed_at = Column(DateTime, nullable=True)
    cancelled_at = Column(DateTime, nullable=True)
    
    # ============================================
    # RELATIONSHIPS
    # ============================================
    items = relationship("OrderItem", backref="order", lazy="select")
    
    loyalty_transaction = relationship(
        "LoyaltyTransaction",
        back_populates="order",
        uselist=False,
        lazy="joined"
    )
    # Access: order.loyalty_transaction (single object, not list)
    # This links to the points earned/redeemed from this order
    
    def __repr__(self):
        return f"<Order(number={self.order_number}, total={self.total_amount})>"


class OrderItem(BaseModel):
    """
    Order item model.
    Individual items in an order.
    """
    
    __tablename__ = "order_items"
    
    # Order reference
    order_id = Column(
        UUID(as_uuid=True),
        ForeignKey("orders.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    
    # Menu item reference
    menu_item_id = Column(
        UUID(as_uuid=True),
        ForeignKey("menu_items.id", ondelete="SET NULL"),
        nullable=True,
    )
    
    # Item details (stored for historical purposes)
    item_name = Column(String(255), nullable=False)
    quantity = Column(Integer, nullable=False)
    unit_price = Column(Numeric(10, 2), nullable=False)
    total_price = Column(Numeric(10, 2), nullable=False)
    
    # Variant selected (if any)
    variant = Column(String(100), nullable=True, comment="Half, Full, etc.")
    
    # Customizations
    customizations = Column(
        JSON,
        nullable=True,
        comment="Customizations and add-ons"
    )
    
    def __repr__(self):
        return f"<OrderItem(name={self.item_name}, qty={self.quantity})>"
