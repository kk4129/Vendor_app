# backend/app/models/customer.py
"""
Customer model.
Restaurant-specific customer records.
"""

from sqlalchemy import Column, String, Integer, Numeric, TIMESTAMP, ForeignKey, UniqueConstraint
from sqlalchemy.dialects.postgresql import UUID, JSONB
from sqlalchemy.orm import relationship
from datetime import datetime

from app.db.base import BaseModel


class Customer(BaseModel):
    """
    Customer model - restaurant-specific customer records.
    Automatically created/updated from orders.
    """
    
    __tablename__ = "customers"
    
    # ========================================
    # FOREIGN KEY
    # ========================================
    
    restaurant_id = Column(
        UUID(as_uuid=True),
        ForeignKey("restaurants.id", ondelete="CASCADE"),
        nullable=False,
        index=True
    )
    
    # ========================================
    # CONTACT INFO
    # ========================================
    
    phone = Column(String(20), nullable=False, index=True)
    name = Column(String(255), nullable=True)
    email = Column(String(255), nullable=True)
    
    # ========================================
    # ORDER STATISTICS
    # ========================================
    
    total_orders = Column(Integer, default=0, nullable=False)
    total_spent = Column(Numeric(10, 2), default=0, nullable=False)
    average_order_value = Column(Numeric(10, 2), default=0, nullable=False)
    
    # ========================================
    # LOYALTY PROGRAM FIELDS (NEW)
    # ========================================
    
    loyalty_points = Column(
        Integer,
        default=0,
        nullable=False,
        comment="Current loyalty points balance"
    )
    
    total_loyalty_earned = Column(
        Integer,
        default=0,
        nullable=False,
        comment="Lifetime points earned"
    )
    
    total_loyalty_redeemed = Column(
        Integer,
        default=0,
        nullable=False,
        comment="Lifetime points redeemed"
    )
    
    # ========================================
    # DATES
    # ========================================
    
    first_order_date = Column(TIMESTAMP, nullable=True)
    last_order_date = Column(TIMESTAMP, nullable=True)
    
    # ========================================
    # JSON DATA
    # ========================================
    
    favorite_items = Column(JSONB, default=list, nullable=False)
    delivery_addresses = Column(JSONB, default=list, nullable=False)
    
    # ========================================
    # RELATIONSHIPS
    # ========================================
    
    # Orders for this customer
    orders = relationship(
        "Order",
        back_populates="customer_record",
        foreign_keys="Order.customer_record_id",
        lazy="select"
    )
    
    # Restaurant relationship
    restaurant = relationship(
        "Restaurant",
        back_populates="customers",
        lazy="select"
    )
    
    # Loyalty transactions relationship
    loyalty_transactions = relationship(
        "LoyaltyTransaction",
        back_populates="customer",
        cascade="all, delete-orphan",
        lazy="dynamic"
    )
    
    # ========================================
    # CONSTRAINTS
    # ========================================
    
    __table_args__ = (
        UniqueConstraint('restaurant_id', 'phone', name='uq_customer_restaurant_phone'),
    )
    
    # ========================================
    # COMPUTED PROPERTIES - SEGMENTS
    # ========================================
    
    @property
    def segment(self) -> str:
        """Get customer segment based on behavior"""
        if self.total_orders < 3:
            return "new"
        elif float(self.total_spent or 0) >= 10000:
            return "vip"
        elif self.total_orders >= 5:
            return "regular"
        elif self.days_since_last_order > 30:
            return "at_risk"
        else:
            return "casual"
    
    @property
    def days_since_last_order(self) -> int:
        """Days since last order"""
        if not self.last_order_date:
            return 9999
        delta = datetime.utcnow() - self.last_order_date
        return delta.days
    
    @property
    def is_active(self) -> bool:
        """Customer ordered in last 30 days"""
        return self.days_since_last_order <= 30
    
    @property
    def is_at_risk(self) -> bool:
        """Customer hasn't ordered in 30-60 days"""
        return 30 < self.days_since_last_order <= 60
    
    @property
    def is_churned(self) -> bool:
        """Customer hasn't ordered in 60+ days"""
        return self.days_since_last_order > 60
    
    @property
    def is_new(self) -> bool:
        """Less than 3 orders"""
        return self.total_orders < 3
    
    @property
    def is_vip(self) -> bool:
        """Spent ₹10,000+"""
        return float(self.total_spent or 0) >= 10000
    
    @property
    def is_regular(self) -> bool:
        """5+ orders"""
        return self.total_orders >= 5
    
    # ========================================
    # COMPUTED PROPERTIES - LOYALTY
    # ========================================
    
    @property
    def loyalty_status(self) -> str:
        """Get loyalty status based on activity"""
        if self.days_since_last_order <= 30:
            return "active"
        elif self.days_since_last_order <= 60:
            return "inactive"
        else:
            return "at_risk"
    
    @property
    def is_loyalty_active(self) -> bool:
        """Are loyalty points still active (not expired)?"""
        # Points expire after 180 days of inactivity
        return self.days_since_last_order <= 180
    
    @property
    def net_loyalty_points(self) -> int:
        """Net points (earned - redeemed) for verification"""
        return self.total_loyalty_earned - self.total_loyalty_redeemed
    
    # ========================================
    # HELPER METHODS
    # ========================================
    
    def add_loyalty_points(self, points: int) -> int:
        """
        Add loyalty points to customer.
        Returns new balance.
        """
        if points <= 0:
            return self.loyalty_points
        
        self.loyalty_points += points
        self.total_loyalty_earned += points
        return self.loyalty_points
    
    def redeem_loyalty_points(self, points: int) -> int:
        """
        Redeem loyalty points from customer.
        Returns new balance.
        Raises ValueError if insufficient points.
        """
        if points <= 0:
            return self.loyalty_points
        
        if points > self.loyalty_points:
            raise ValueError(
                f"Insufficient points. Has {self.loyalty_points}, "
                f"trying to redeem {points}"
            )
        
        self.loyalty_points -= points
        self.total_loyalty_redeemed += points
        return self.loyalty_points
    
    def adjust_loyalty_points(self, points: int, is_addition: bool = True) -> int:
        """
        Manually adjust loyalty points.
        Returns new balance.
        """
        if is_addition:
            self.loyalty_points += abs(points)
            self.total_loyalty_earned += abs(points)
        else:
            deduct = min(abs(points), self.loyalty_points)
            self.loyalty_points -= deduct
            self.total_loyalty_redeemed += deduct
        
        return self.loyalty_points
    
    def __repr__(self):
        return f"<Customer(phone={self.phone}, orders={self.total_orders}, points={self.loyalty_points})>"