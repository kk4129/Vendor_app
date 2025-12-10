# backend/app/models/loyalty.py
"""
Loyalty Program Models

Contains all SQLAlchemy models for the loyalty program:
- LoyaltyTransaction: Records all point transactions (earn, redeem, adjust, etc.)
- LoyaltyReward: Reward catalog items customers can redeem
- LoyaltyAdjustment: Manual point adjustments with audit trail

Usage:
    from app.models.loyalty import LoyaltyTransaction, LoyaltyReward, LoyaltyAdjustment
"""

import uuid
from datetime import datetime
from typing import Optional, Dict, Any

from sqlalchemy import (
    Column,
    String,
    Integer,
    Text,
    Boolean,
    DateTime,
    ForeignKey,
    Index,
    func,
)
from sqlalchemy.dialects.postgresql import UUID, JSONB
from sqlalchemy.orm import relationship

from app.db.base import Base


# =============================================================================
# LOYALTY TRANSACTION MODEL
# =============================================================================

class LoyaltyTransaction(Base):
    """
    Tracks all loyalty points transactions.
    
    Every time points are earned, redeemed, adjusted, or expired, 
    a record is created here. Provides complete audit trail.
    
    Transaction Types:
        - earn: Points awarded from completed order
        - redeem: Points used for discount/reward
        - expire: Points expired due to inactivity
        - adjust: Manual adjustment by staff
        - bonus: Bonus points (welcome, birthday, etc.)
        - refund: Points refunded from cancelled redemption
    
    Attributes:
        id: Unique transaction identifier
        customer_id: Customer who owns the points
        restaurant_id: Restaurant this transaction belongs to
        order_id: Related order (for earn/redeem from orders)
        transaction_type: Type of transaction
        points: Points amount (+ve for credit, -ve for debit)
        balance_after: Customer's balance after this transaction
        description: Human-readable description
        reference_id: Optional reference (adjustment_id, reward_id, etc.)
        reference_type: Type of reference (adjustment, reward, bonus)
        metadata: Additional data as JSON
        created_at: When transaction occurred
    """
    
    __tablename__ = "loyalty_transactions"
    
    # -------------------------------------------------------------------------
    # Primary Key
    # -------------------------------------------------------------------------
    
    id = Column(
        UUID(as_uuid=True),
        primary_key=True,
        default=uuid.uuid4,
        index=True
    )
    
    # -------------------------------------------------------------------------
    # Foreign Keys
    # -------------------------------------------------------------------------
    
    customer_id = Column(
        UUID(as_uuid=True),
        ForeignKey("customers.id", ondelete="CASCADE"),  # Changed from users to customers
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
    
    # -------------------------------------------------------------------------
    # Transaction Data
    # -------------------------------------------------------------------------
    
    transaction_type = Column(
        String(20),
        nullable=False,
        index=True,
        comment="Type: earn, redeem, expire, adjust, bonus, refund"
    )
    
    points = Column(
        Integer,
        nullable=False,
        comment="Points: positive for credit, negative for debit"
    )
    
    balance_after = Column(
        Integer,
        nullable=False,
        comment="Customer's total balance after this transaction"
    )
    
    description = Column(
        Text,
        nullable=True,
        comment="Human-readable description"
    )
    
    # -------------------------------------------------------------------------
    # Reference Tracking (NEW - for adjustments, rewards, bonuses)
    # -------------------------------------------------------------------------
    
    reference_id = Column(
        UUID(as_uuid=True),
        nullable=True,
        comment="ID of related entity (adjustment, reward, bonus rule)"
    )
    
    reference_type = Column(
        String(50),
        nullable=True,
        comment="Type of reference: adjustment, reward, bonus, tier_upgrade"
    )
    
    # -------------------------------------------------------------------------
    # Extra Data (NEW) - Note: 'metadata' is reserved in SQLAlchemy
    # -------------------------------------------------------------------------
    
    extra_data = Column(
        JSONB,
        nullable=True,
        default=dict,
        comment="Additional transaction data as JSON"
    )
    
    # -------------------------------------------------------------------------
    # Timestamp
    # -------------------------------------------------------------------------
    
    created_at = Column(
        DateTime,
        nullable=False,
        server_default=func.now(),
        index=True
    )
    
    # -------------------------------------------------------------------------
    # Relationships
    # -------------------------------------------------------------------------
    
    customer = relationship(
        "Customer",  # Changed from User to Customer
        back_populates="loyalty_transactions"
    )
    
    restaurant = relationship(
        "Restaurant",
        back_populates="loyalty_transactions"
    )
    
    order = relationship(
        "Order",
        back_populates="loyalty_transaction"
    )
    
    # -------------------------------------------------------------------------
    # Table Indexes
    # -------------------------------------------------------------------------
    
    __table_args__ = (
        Index(
            "idx_loyalty_trans_customer_created",
            customer_id,
            created_at.desc()
        ),
        Index(
            "idx_loyalty_trans_restaurant_created",
            restaurant_id,
            created_at.desc()
        ),
    )
    
    # -------------------------------------------------------------------------
    # Helper Properties
    # -------------------------------------------------------------------------
    
    @property
    def is_credit(self) -> bool:
        """Returns True if this transaction added points."""
        return self.points > 0
    
    @property
    def is_debit(self) -> bool:
        """Returns True if this transaction removed points."""
        return self.points < 0
    
    @property
    def absolute_points(self) -> int:
        """Returns absolute value of points."""
        return abs(self.points)
    
    # -------------------------------------------------------------------------
    # Helper Methods
    # -------------------------------------------------------------------------
    
    def to_dict(self) -> Dict[str, Any]:
        """Convert to dictionary for API responses."""
        return {
            "id": str(self.id),
            "customer_id": str(self.customer_id),
            "restaurant_id": str(self.restaurant_id),
            "order_id": str(self.order_id) if self.order_id else None,
            "transaction_type": self.transaction_type,
            "points": self.points,
            "balance_after": self.balance_after,
            "description": self.description,
            "reference_id": str(self.reference_id) if self.reference_id else None,
            "reference_type": self.reference_type,
            "extra_data": self.extra_data,
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }
    
    def __repr__(self) -> str:
        sign = "+" if self.is_credit else ""
        return (
            f"<LoyaltyTransaction("
            f"type={self.transaction_type}, "
            f"points={sign}{self.points}, "
            f"balance={self.balance_after}"
            f")>"
        )
    
    # -------------------------------------------------------------------------
    # Factory Methods
    # -------------------------------------------------------------------------
    
    @classmethod
    def create_earn_transaction(
        cls,
        customer_id: uuid.UUID,
        restaurant_id: uuid.UUID,
        order_id: uuid.UUID,
        points: int,
        balance_after: int,
        order_amount: float,
        bonus_multiplier: float = 1.0
    ) -> "LoyaltyTransaction":
        """Factory method to create an EARN transaction."""
        description = f"Earned from order (₹{order_amount:.0f})"
        if bonus_multiplier > 1.0:
            description += f" - {bonus_multiplier}x bonus"
        
        return cls(
            customer_id=customer_id,
            restaurant_id=restaurant_id,
            order_id=order_id,
            transaction_type="earn",
            points=points,
            balance_after=balance_after,
            description=description,
            extra_data={
                "order_amount": float(order_amount),
                "bonus_multiplier": bonus_multiplier
            }
        )
    
    @classmethod
    def create_redeem_transaction(
        cls,
        customer_id: uuid.UUID,
        restaurant_id: uuid.UUID,
        order_id: Optional[uuid.UUID],
        points: int,
        balance_after: int,
        discount_value: float,
        reward_id: Optional[uuid.UUID] = None,
        reward_name: Optional[str] = None
    ) -> "LoyaltyTransaction":
        """Factory method to create a REDEEM transaction."""
        if reward_name:
            description = f"Redeemed for {reward_name}"
        else:
            description = f"Redeemed for ₹{discount_value:.2f} off"
        
        return cls(
            customer_id=customer_id,
            restaurant_id=restaurant_id,
            order_id=order_id,
            transaction_type="redeem",
            points=-abs(points),
            balance_after=balance_after,
            description=description,
            reference_id=reward_id,
            reference_type="reward" if reward_id else None,
            extra_data={
                "discount_value": float(discount_value),
                "reward_name": reward_name
            }
        )
    
    @classmethod
    def create_adjustment_transaction(
        cls,
        customer_id: uuid.UUID,
        restaurant_id: uuid.UUID,
        adjustment_id: uuid.UUID,
        points: int,
        balance_after: int,
        reason: str,
        adjusted_by_name: str
    ) -> "LoyaltyTransaction":
        """Factory method to create an ADJUST transaction."""
        action = "Added" if points > 0 else "Deducted"
        description = f"{action} {abs(points)} pts by {adjusted_by_name}: {reason}"
        
        return cls(
            customer_id=customer_id,
            restaurant_id=restaurant_id,
            order_id=None,
            transaction_type="adjust",
            points=points,
            balance_after=balance_after,
            description=description,
            reference_id=adjustment_id,
            reference_type="adjustment",
            extra_data={
                "reason": reason,
                "adjusted_by": adjusted_by_name
            }
        )


# =============================================================================
# LOYALTY REWARD MODEL
# =============================================================================

class LoyaltyReward(Base):
    """
    Loyalty reward catalog item.
    
    Represents a reward that customers can redeem using their loyalty points.
    Each restaurant has its own reward catalog.
    
    Reward Types:
        - free_item: Specific menu item free
        - discount_flat: Flat ₹ discount
        - discount_percent: Percentage discount
        - free_delivery: Free delivery
        - upgrade: Size/portion upgrade
    
    Attributes:
        id: Unique reward identifier
        restaurant_id: Restaurant that owns this reward
        name: Display name (e.g., "Free Soft Drink")
        description: Detailed description for customers
        points_required: Points needed to redeem
        reward_type: Type of reward
        reward_value: Type-specific configuration as JSON
        menu_item_id: Optional link to specific menu item
        image_url: Optional reward image
        is_active: Whether reward is currently available
        usage_limit: Maximum total redemptions (null = unlimited)
        usage_count: Current number of redemptions
        valid_from: When reward becomes available
        valid_until: When reward expires
        display_order: Sort order in catalog
    """
    
    __tablename__ = "loyalty_rewards"
    
    # -------------------------------------------------------------------------
    # Primary Key
    # -------------------------------------------------------------------------
    
    id = Column(
        UUID(as_uuid=True),
        primary_key=True,
        default=uuid.uuid4
    )
    
    # -------------------------------------------------------------------------
    # Foreign Keys
    # -------------------------------------------------------------------------
    
    restaurant_id = Column(
        UUID(as_uuid=True),
        ForeignKey("restaurants.id", ondelete="CASCADE"),
        nullable=False,
        index=True
    )
    
    menu_item_id = Column(
        UUID(as_uuid=True),
        ForeignKey("menu_items.id", ondelete="SET NULL"),
        nullable=True
    )
    
    # -------------------------------------------------------------------------
    # Reward Information
    # -------------------------------------------------------------------------
    
    name = Column(
        String(100),
        nullable=False
    )
    
    description = Column(
        Text,
        nullable=True
    )
    
    points_required = Column(
        Integer,
        nullable=False
    )
    
    reward_type = Column(
        String(30),
        nullable=False,
        comment="Type: free_item, discount_flat, discount_percent, free_delivery, upgrade"
    )
    
    reward_value = Column(
        JSONB,
        nullable=False,
        default=dict,
        comment="Type-specific reward configuration"
    )
    
    image_url = Column(
        Text,
        nullable=True
    )
    
    # -------------------------------------------------------------------------
    # Availability & Status
    # -------------------------------------------------------------------------
    
    is_active = Column(
        Boolean,
        nullable=False,
        default=True,
        index=True
    )
    
    usage_limit = Column(
        Integer,
        nullable=True,
        comment="Maximum total redemptions (null = unlimited)"
    )
    
    usage_count = Column(
        Integer,
        nullable=False,
        default=0
    )
    
    per_customer_limit = Column(
        Integer,
        nullable=True,
        comment="Max redemptions per customer (null = unlimited)"
    )
    
    # -------------------------------------------------------------------------
    # Validity Period
    # -------------------------------------------------------------------------
    
    valid_from = Column(
        DateTime,
        nullable=True
    )
    
    valid_until = Column(
        DateTime,
        nullable=True
    )
    
    # -------------------------------------------------------------------------
    # Display & Terms
    # -------------------------------------------------------------------------
    
    display_order = Column(
        Integer,
        nullable=False,
        default=0
    )
    
    terms_conditions = Column(
        Text,
        nullable=True
    )
    
    # -------------------------------------------------------------------------
    # Timestamps
    # -------------------------------------------------------------------------
    
    created_at = Column(
        DateTime,
        nullable=False,
        default=datetime.utcnow
    )
    
    updated_at = Column(
        DateTime,
        nullable=False,
        default=datetime.utcnow,
        onupdate=datetime.utcnow
    )
    
    # -------------------------------------------------------------------------
    # Relationships
    # -------------------------------------------------------------------------
    
    restaurant = relationship(
        "Restaurant",
        back_populates="loyalty_rewards"
    )
    
    menu_item = relationship(
        "MenuItem",
        foreign_keys=[menu_item_id]
    )
    
    # -------------------------------------------------------------------------
    # Table Indexes
    # -------------------------------------------------------------------------
    
    __table_args__ = (
        Index(
            "idx_loyalty_rewards_restaurant_active",
            restaurant_id,
            is_active
        ),
    )
    
    # -------------------------------------------------------------------------
    # Helper Properties
    # -------------------------------------------------------------------------
    
    @property
    def is_available(self) -> bool:
        """Check if reward is currently available for redemption."""
        if not self.is_active:
            return False
        
        now = datetime.utcnow()
        
        if self.valid_from and now < self.valid_from:
            return False
        
        if self.valid_until and now > self.valid_until:
            return False
        
        if self.usage_limit and self.usage_count >= self.usage_limit:
            return False
        
        return True
    
    @property
    def remaining_redemptions(self) -> Optional[int]:
        """Get remaining redemptions before limit. None if unlimited."""
        if self.usage_limit is None:
            return None
        return max(0, self.usage_limit - self.usage_count)
    
    @property
    def is_expired(self) -> bool:
        """Check if reward has passed its valid_until date."""
        if self.valid_until is None:
            return False
        return datetime.utcnow() > self.valid_until
    
    @property
    def is_sold_out(self) -> bool:
        """Check if reward has reached its usage limit."""
        if self.usage_limit is None:
            return False
        return self.usage_count >= self.usage_limit
    
    # -------------------------------------------------------------------------
    # Helper Methods
    # -------------------------------------------------------------------------
    
    def increment_usage(self) -> None:
        """Increment usage count after successful redemption."""
        self.usage_count += 1
    
    def to_dict(self) -> Dict[str, Any]:
        """Convert to dictionary for API responses."""
        return {
            "id": str(self.id),
            "restaurant_id": str(self.restaurant_id),
            "name": self.name,
            "description": self.description,
            "points_required": self.points_required,
            "reward_type": self.reward_type,
            "reward_value": self.reward_value,
            "menu_item_id": str(self.menu_item_id) if self.menu_item_id else None,
            "image_url": self.image_url,
            "is_active": self.is_active,
            "is_available": self.is_available,
            "usage_limit": self.usage_limit,
            "usage_count": self.usage_count,
            "remaining_redemptions": self.remaining_redemptions,
            "per_customer_limit": self.per_customer_limit,
            "valid_from": self.valid_from.isoformat() if self.valid_from else None,
            "valid_until": self.valid_until.isoformat() if self.valid_until else None,
            "is_expired": self.is_expired,
            "is_sold_out": self.is_sold_out,
            "display_order": self.display_order,
            "terms_conditions": self.terms_conditions,
            "created_at": self.created_at.isoformat() if self.created_at else None,
            "updated_at": self.updated_at.isoformat() if self.updated_at else None,
        }
    
    def __repr__(self) -> str:
        status = "✓" if self.is_available else "✗"
        return (
            f"<LoyaltyReward("
            f"name='{self.name}', "
            f"points={self.points_required}, "
            f"available={status}"
            f")>"
        )


# =============================================================================
# LOYALTY ADJUSTMENT MODEL
# =============================================================================

class LoyaltyAdjustment(Base):
    """
    Manual loyalty point adjustment record.
    
    Created when staff manually adds or deducts points from a customer's
    account. Provides complete audit trail for accountability.
    
    Attributes:
        id: Unique adjustment identifier
        customer_id: Customer whose points are adjusted
        restaurant_id: Restaurant making the adjustment
        adjusted_by: Staff member who made the adjustment
        adjustment_type: 'add' or 'deduct'
        points: Absolute points value (always positive)
        balance_before: Customer's balance before adjustment
        balance_after: Customer's balance after adjustment
        reason: Predefined reason category
        notes: Additional notes/explanation
        created_at: When adjustment was made
    """
    
    __tablename__ = "loyalty_adjustments"
    
    # -------------------------------------------------------------------------
    # Primary Key
    # -------------------------------------------------------------------------
    
    id = Column(
        UUID(as_uuid=True),
        primary_key=True,
        default=uuid.uuid4
    )
    
    # -------------------------------------------------------------------------
    # Foreign Keys
    # -------------------------------------------------------------------------
    
    customer_id = Column(
        UUID(as_uuid=True),
        ForeignKey("customers.id", ondelete="CASCADE"),  # Changed from users to customers
        nullable=False,
        index=True
    )
    
    restaurant_id = Column(
        UUID(as_uuid=True),
        ForeignKey("restaurants.id", ondelete="CASCADE"),
        nullable=False,
        index=True
    )
    
    adjusted_by = Column(
        UUID(as_uuid=True),
        ForeignKey("users.id", ondelete="SET NULL"),  # Keep as users (staff member)
        nullable=True,
        index=True
    )
    
    # -------------------------------------------------------------------------
    # Adjustment Data
    # -------------------------------------------------------------------------
    
    adjustment_type = Column(
        String(10),
        nullable=False,
        comment="Type: 'add' or 'deduct'"
    )
    
    points = Column(
        Integer,
        nullable=False,
        comment="Absolute points value (always positive)"
    )
    
    balance_before = Column(
        Integer,
        nullable=False
    )
    
    balance_after = Column(
        Integer,
        nullable=False
    )
    
    # -------------------------------------------------------------------------
    # Reason & Notes
    # -------------------------------------------------------------------------
    
    reason = Column(
        String(50),
        nullable=False
    )
    
    notes = Column(
        Text,
        nullable=True
    )
    
    # -------------------------------------------------------------------------
    # Timestamp
    # -------------------------------------------------------------------------
    
    created_at = Column(
        DateTime,
        nullable=False,
        default=datetime.utcnow,
        index=True
    )
    
    # -------------------------------------------------------------------------
    # Relationships
    # -------------------------------------------------------------------------
    
    customer = relationship(
        "Customer",  # Changed from User to Customer
        foreign_keys=[customer_id],
        backref="loyalty_adjustments"
    )
    
    restaurant = relationship(
        "Restaurant",
        back_populates="loyalty_adjustments"
    )
    
    adjuster = relationship(
        "User",
        foreign_keys=[adjusted_by]
    )
    
    # -------------------------------------------------------------------------
    # Table Indexes
    # -------------------------------------------------------------------------
    
    __table_args__ = (
        Index(
            "idx_loyalty_adj_customer_created",
            customer_id,
            created_at.desc()
        ),
        Index(
            "idx_loyalty_adj_restaurant_created",
            restaurant_id,
            created_at.desc()
        ),
    )
    
    # -------------------------------------------------------------------------
    # Helper Properties
    # -------------------------------------------------------------------------
    
    @property
    def is_addition(self) -> bool:
        """Returns True if this was a point addition."""
        return self.adjustment_type == "add"
    
    @property
    def is_deduction(self) -> bool:
        """Returns True if this was a point deduction."""
        return self.adjustment_type == "deduct"
    
    @property
    def signed_points(self) -> int:
        """Returns points with sign (+ve for add, -ve for deduct)."""
        return self.points if self.is_addition else -self.points
    
    # -------------------------------------------------------------------------
    # Helper Methods
    # -------------------------------------------------------------------------
    
    def to_dict(self) -> Dict[str, Any]:
        """Convert to dictionary for API responses."""
        return {
            "id": str(self.id),
            "customer_id": str(self.customer_id),
            "restaurant_id": str(self.restaurant_id),
            "adjusted_by": str(self.adjusted_by) if self.adjusted_by else None,
            "adjustment_type": self.adjustment_type,
            "points": self.points,
            "signed_points": self.signed_points,
            "balance_before": self.balance_before,
            "balance_after": self.balance_after,
            "reason": self.reason,
            "notes": self.notes,
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }
    
    def __repr__(self) -> str:
        sign = "+" if self.is_addition else "-"
        return (
            f"<LoyaltyAdjustment("
            f"type={self.adjustment_type}, "
            f"points={sign}{self.points}, "
            f"reason='{self.reason}'"
            f")>"
        )
    
    # -------------------------------------------------------------------------
    # Factory Methods
    # -------------------------------------------------------------------------
    
    @classmethod
    def create_addition(
        cls,
        customer_id: uuid.UUID,
        restaurant_id: uuid.UUID,
        adjusted_by: uuid.UUID,
        points: int,
        balance_before: int,
        reason: str,
        notes: Optional[str] = None
    ) -> "LoyaltyAdjustment":
        """Factory method to create a point addition."""
        return cls(
            customer_id=customer_id,
            restaurant_id=restaurant_id,
            adjusted_by=adjusted_by,
            adjustment_type="add",
            points=abs(points),
            balance_before=balance_before,
            balance_after=balance_before + abs(points),
            reason=reason,
            notes=notes
        )
    
    @classmethod
    def create_deduction(
        cls,
        customer_id: uuid.UUID,
        restaurant_id: uuid.UUID,
        adjusted_by: uuid.UUID,
        points: int,
        balance_before: int,
        reason: str,
        notes: Optional[str] = None
    ) -> "LoyaltyAdjustment":
        """Factory method to create a point deduction."""
        points = abs(points)
        
        if points > balance_before:
            raise ValueError(
                f"Cannot deduct {points} points. "
                f"Customer only has {balance_before} points."
            )
        
        return cls(
            customer_id=customer_id,
            restaurant_id=restaurant_id,
            adjusted_by=adjusted_by,
            adjustment_type="deduct",
            points=points,
            balance_before=balance_before,
            balance_after=balance_before - points,
            reason=reason,
            notes=notes
        )