"""
Cart models.
Shopping cart for users before checkout.
"""

from sqlalchemy import Column, String, Integer, Numeric, JSON, ForeignKey, Boolean, Enum as SQLEnum
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import relationship
import enum

from app.db.base import BaseModel


class CartStatus(str, enum.Enum):
    """Cart status enum"""
    IN_CART = "in_cart"
    SENT_TO_CHECKOUT = "sent_to_checkout"
    CONVERTED = "converted"  # Converted to order
    ABANDONED = "abandoned"


class Cart(BaseModel):
    """
    Cart model.
    Represents a user's shopping cart for a specific restaurant.
    Each user can have one active cart per restaurant.
    """
    
    __tablename__ = "carts"
    
    # User reference (authenticated user)
    user_id = Column(
        UUID(as_uuid=True),
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    
    # Restaurant reference
    restaurant_id = Column(
        UUID(as_uuid=True),
        ForeignKey("restaurants.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    
    # Cart status
    status = Column(
        String(20),
        default=CartStatus.IN_CART.value,
        nullable=False,
        index=True,
        comment="in_cart, sent_to_checkout, converted, abandoned"
    )
    
    # Order type preference
    order_type = Column(
        String(20),
        default="delivery",
        nullable=False,
        comment="delivery, takeaway, dine_in"
    )
    
    # Delivery details (for delivery orders)
    delivery_address = Column(String(500), nullable=True)
    delivery_instructions = Column(String(255), nullable=True)
    
    # Pricing (calculated fields)
    subtotal = Column(Numeric(10, 2), default=0.00, nullable=False)
    discount_amount = Column(Numeric(10, 2), default=0.00)
    delivery_charges = Column(Numeric(10, 2), default=0.00)
    tax_amount = Column(Numeric(10, 2), default=0.00)
    total_amount = Column(Numeric(10, 2), default=0.00, nullable=False)
    
    # Coupon/Promo
    coupon_code = Column(String(50), nullable=True)
    
    # Special instructions for the entire order
    special_instructions = Column(String(500), nullable=True)
    
    # ============================================
    # RELATIONSHIPS
    # ============================================
    
    user = relationship("User", back_populates="carts", lazy="select")
    restaurant = relationship("Restaurant", lazy="select")
    items = relationship(
        "CartItem",
        back_populates="cart",
        cascade="all, delete-orphan",
        lazy="select"
    )
    
    def __repr__(self):
        return f"<Cart(user_id={self.user_id}, restaurant={self.restaurant_id}, status={self.status})>"


class CartItem(BaseModel):
    """
    Cart item model.
    Individual items in a cart.
    """
    
    __tablename__ = "cart_items"
    
    # Cart reference
    cart_id = Column(
        UUID(as_uuid=True),
        ForeignKey("carts.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    
    # Menu item reference
    menu_item_id = Column(
        UUID(as_uuid=True),
        ForeignKey("menu_items.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    
    # Item details (denormalized for cart display)
    item_name = Column(String(255), nullable=False)
    item_image_url = Column(String(500), nullable=True)
    item_type = Column(String(10), nullable=False, comment="veg, non_veg, egg")
    
    # Quantity
    quantity = Column(Integer, default=1, nullable=False)
    
    # Pricing
    unit_price = Column(Numeric(10, 2), nullable=False)
    total_price = Column(Numeric(10, 2), nullable=False)
    
    # Variant selection (if applicable)
    variant_name = Column(String(100), nullable=True, comment="Half, Full, Small, Large, etc.")
    variant_price = Column(Numeric(10, 2), nullable=True)
    
    # Addons/Customizations (JSON array)
    addons = Column(
        JSON,
        nullable=True,
        comment='[{"name": "Extra Cheese", "price": 30}, ...]'
    )
    addons_total = Column(Numeric(10, 2), default=0.00)
    
    # Item-specific instructions
    special_instructions = Column(String(255), nullable=True)
    
    # ============================================
    # RELATIONSHIPS
    # ============================================
    
    cart = relationship("Cart", back_populates="items")
    menu_item = relationship("MenuItem", lazy="select")
    
    def __repr__(self):
        return f"<CartItem(item={self.item_name}, qty={self.quantity}, price={self.total_price})>"