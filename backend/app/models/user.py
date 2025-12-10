# backend/app/models/user.py
from sqlalchemy import Column, String, Boolean, DateTime, Integer, TIMESTAMP
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import relationship

from app.db.base import BaseModel


class User(BaseModel):
    """
    User model for authentication.
    Uses phone number as primary identifier (Indian +91 numbers).
    
    NOTE: This is for AUTHENTICATION only.
    Customer data (orders, loyalty) is stored in the Customer model per restaurant.
    """
    
    __tablename__ = "users"
    
    # ============================================
    # PHONE NUMBER (primary identifier)
    # ============================================
    
    phone = Column(
        String(15),
        unique=True,
        nullable=False,
        index=True,
        comment="Phone number with country code, e.g., +919876543210"
    )
    
    # ============================================
    # OPTIONAL FIELDS
    # ============================================
    
    name = Column(String(255), nullable=True)
    email = Column(String(255), nullable=True)
    
    # ============================================
    # ACCOUNT STATUS
    # ============================================
    
    is_active = Column(Boolean, default=True, nullable=False)
    is_verified = Column(Boolean, default=False, nullable=False)
    
    # Last login tracking
    last_login_at = Column(DateTime, nullable=True)
    
    # ============================================
    # LEGACY LOYALTY FIELDS (kept for backwards compatibility)
    # NOTE: Actual loyalty data is now in Customer model per restaurant
    # ============================================
    
    loyalty_points = Column(Integer, default=0, nullable=False)
    last_order_date = Column(TIMESTAMP, nullable=True)
    
    # ============================================
    # RELATIONSHIPS
    # ============================================
    
    # Orders placed by this user (as authenticated user)
    orders = relationship(
        "Order",
        back_populates="customer",
        foreign_keys="Order.customer_id"
    )
    
    # ============================================
    # NOTE: Removed relationships that caused errors:
    # - loyalty_transactions → now links to Customer, not User
    # - restaurants → only add if Restaurant has 'owner' back_populates
    # ============================================
    
    # ============================================
    # HELPER PROPERTIES
    # ============================================
    
    @property
    def has_loyalty_points(self) -> bool:
        """Does user have any points? (Legacy - use Customer model instead)"""
        return self.loyalty_points > 0
    
    @property
    def days_since_last_order(self) -> int:
        """How many days since last order? (Legacy - use Customer model instead)"""
        if not self.last_order_date:
            return 9999
        
        from datetime import datetime
        delta = datetime.utcnow() - self.last_order_date
        return delta.days
    
    @property
    def is_loyalty_active(self) -> bool:
        """Are points still active? (Legacy - use Customer model instead)"""
        return self.days_since_last_order < 180
    
    def __repr__(self):
        return f"<User(phone={self.phone}, name={self.name})>"