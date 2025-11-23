

from sqlalchemy import Column, String, Boolean, DateTime, Integer, TIMESTAMP
from sqlalchemy.orm import relationship

from app.db.base import BaseModel


class User(BaseModel):
    """
    User model for authentication.
    Uses phone number as primary identifier (Indian +91 numbers).
    """
    
    __tablename__ = "users"
    
    # Phone number (primary identifier)
    phone = Column(
        String(15),
        unique=True,
        nullable=False,
        index=True,
        comment="Phone number with country code, e.g., +919876543210"
    )
    
    # Optional fields
    name = Column(String(255), nullable=True)
    email = Column(String(255), nullable=True)
    
    # Account status
    is_active = Column(Boolean, default=True, nullable=False)
    is_verified = Column(Boolean, default=False, nullable=False)
    
    # Last login tracking
    last_login_at = Column(DateTime, nullable=True)
    
    # ============================================
    # LOYALTY FIELDS (NEW)
    # ============================================
    loyalty_points = Column(Integer, default=0, nullable=False)
    # Current loyalty points balance
    
    last_order_date = Column(TIMESTAMP, nullable=True)
    # When customer last ordered (for inactivity expiry tracking)
    
    # ============================================
    # RELATIONSHIPS
    # ============================================
    loyalty_transactions = relationship(
        "LoyaltyTransaction",
        back_populates="customer",
        cascade="all, delete-orphan",
        lazy="dynamic"
    )
    # Access: user.loyalty_transactions.all()
    
    # ============================================
    # LOYALTY HELPER PROPERTIES
    # ============================================
    @property
    def has_loyalty_points(self) -> bool:
        """Does customer have any points?"""
        return self.loyalty_points > 0
    
    @property
    def days_since_last_order(self) -> int:
        """How many days since last order?"""
        if not self.last_order_date:
            return 9999  # Never ordered
        
        from datetime import datetime
        delta = datetime.utcnow() - self.last_order_date
        return delta.days
    
    @property
    def is_loyalty_active(self) -> bool:
        """Are points still active? (Not expired due to 6 months inactivity)"""
        return self.days_since_last_order < 180  # 6 months = 180 days
    
    def __repr__(self):
        return f"<User(phone={self.phone}, name={self.name})>"
