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
    
    # Foreign key
    restaurant_id = Column(
        UUID(as_uuid=True),
        ForeignKey("restaurants.id", ondelete="CASCADE"),
        nullable=False,
        index=True
    )
    
    # Contact info
    phone = Column(String(20), nullable=False, index=True)
    name = Column(String(255), nullable=True)
    email = Column(String(255), nullable=True)
    
    # Order statistics
    total_orders = Column(Integer, default=0, nullable=False)
    total_spent = Column(Numeric(10, 2), default=0, nullable=False)
    average_order_value = Column(Numeric(10, 2), default=0, nullable=False)
    
    # Dates
    first_order_date = Column(TIMESTAMP, nullable=True)
    last_order_date = Column(TIMESTAMP, nullable=True)
    
    # JSON data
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
    
    # Restaurant relationship - THIS WAS MISSING!
    restaurant = relationship(
        "Restaurant",
        back_populates="customers",
        lazy="select"
    )
    
    # ========================================
    # CONSTRAINTS
    # ========================================
    
    __table_args__ = (
        UniqueConstraint('restaurant_id', 'phone', name='uq_customer_restaurant_phone'),
    )
    
    # ========================================
    # COMPUTED PROPERTIES
    # ========================================
    
    @property
    def segment(self) -> str:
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
        if not self.last_order_date:
            return 9999
        delta = datetime.utcnow() - self.last_order_date
        return delta.days
    
    @property
    def is_active(self) -> bool:
        return self.days_since_last_order <= 30
    
    @property
    def is_at_risk(self) -> bool:
        return 30 < self.days_since_last_order <= 60
    
    @property
    def is_churned(self) -> bool:
        return self.days_since_last_order > 60
    
    @property
    def is_new(self) -> bool:
        return self.total_orders < 3
    
    @property
    def is_vip(self) -> bool:
        return float(self.total_spent or 0) >= 10000
    
    @property
    def is_regular(self) -> bool:
        return self.total_orders >= 5
    
    def __repr__(self):
        return f"<Customer(phone={self.phone}, orders={self.total_orders})>"