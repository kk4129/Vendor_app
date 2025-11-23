"""
Loyalty Program Models
"""
from sqlalchemy import Column, String, Integer, Text, TIMESTAMP, ForeignKey, func
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import relationship
import uuid
from datetime import datetime

from app.db.base import Base


class LoyaltyTransaction(Base):
    """
    Tracks all loyalty points transactions (earning and redemption)
    
    Every time points are earned, redeemed, or expired, a record is created here.
    This provides complete audit trail of all point changes.
    """
    __tablename__ = "loyalty_transactions"
    
    # Primary key
    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4, index=True)
    
    # Foreign keys
    customer_id = Column(
        UUID(as_uuid=True), 
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
        index=True
    )
    
    restaurant_id = Column(
        UUID(as_uuid=True),
        ForeignKey("restaurants.id", ondelete="CASCADE"),
        nullable=False,
        index=True
    )
    
    order_id = Column(
        UUID(as_uuid=True),
        ForeignKey("orders.id", ondelete="SET NULL"),
        nullable=True
    )
    
    # Transaction details
    transaction_type = Column(String(20), nullable=False)
    # Values: 'earn', 'redeem', 'expire'
    
    points = Column(Integer, nullable=False)
    # Positive for earning, negative for redemption
    
    balance_after = Column(Integer, nullable=False)
    # Snapshot of total points after this transaction
    
    description = Column(Text, nullable=True)
    # Human-readable: "Earned from order #ORD-123"
    
    # Timestamp
    created_at = Column(
        TIMESTAMP, 
        nullable=False, 
        server_default=func.now(),
        index=True
    )
    
    # ============================================
    # RELATIONSHIPS (NOW UNCOMMENTED)
    # ============================================
    customer = relationship("User", back_populates="loyalty_transactions")
    restaurant = relationship("Restaurant", back_populates="loyalty_transactions")
    order = relationship("Order", back_populates="loyalty_transaction")
    
    def __repr__(self):
        return f"<LoyaltyTransaction(customer={self.customer_id}, points={self.points})>"
