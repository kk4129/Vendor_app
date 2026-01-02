"""
Restaurant model.
Stores restaurant business information.
"""

from sqlalchemy import Column, String, Text, Boolean, JSON, ForeignKey
from sqlalchemy.dialects.postgresql import UUID, JSONB
from sqlalchemy.orm import relationship
from typing import Optional, Dict, Any

from app.db.base import BaseModel


class Restaurant(BaseModel):
    """
    Restaurant model.
    Each restaurant is owned by a user and has its own menu, orders, etc.
    """
    
    __tablename__ = "restaurants"
    
    # Owner reference
    owner_id = Column(
        UUID(as_uuid=True),
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    
    # Basic Information
    name = Column(String(255), nullable=False, index=True)
    slug = Column(
        String(255),
        unique=True,
        nullable=True,
        index=True,
        comment="URL-friendly name for website: restaurantname.shopinstreet.com"
    )
    description = Column(Text, nullable=True)
    
    # Contact Information
    phone = Column(String(15), nullable=False)
    email = Column(String(255), nullable=True)
    
    # Address
    address = Column(Text, nullable=False)
    city = Column(String(100), nullable=False, index=True)
    state = Column(String(100), nullable=False)
    pincode = Column(String(10), nullable=False)
    latitude = Column(String(20), nullable=True)
    longitude = Column(String(20), nullable=True)
    
    # Business Documents
    gstin = Column(String(15), nullable=True, comment="GST Identification Number")
    fssai_license = Column(String(14), nullable=True, comment="FSSAI License Number")
    pan = Column(String(10), nullable=True, comment="PAN Number")
    
    # Business Details
    cuisine_types = Column(
        JSON,
        nullable=True,
        comment="Array of cuisine types: ['North Indian', 'Chinese', 'Bakery']"
    )
    
    # Media
    logo_url = Column(Text, nullable=True)
    banner_url = Column(Text, nullable=True)
    
    # Operating Hours (JSON)
    operating_hours = Column(
        JSON,
        nullable=True,
        comment="Operating hours: {monday: '9:00-22:00', tuesday: '9:00-22:00', ...}"
    )
    
    # Features
    is_active = Column(Boolean, default=True, nullable=False)
    subscription_plan = Column(
        String(50),
        default="free",
        nullable=False,
        comment="Subscription: free, pro, enterprise"
    )
    
    # ============================================
    # LOYALTY PROGRAM FIELDS (NEW)
    # ============================================
    loyalty_enabled = Column(Boolean, default=False, nullable=False)
    # Is loyalty program turned on for this restaurant?
    
    loyalty_config = Column(JSONB, nullable=True)
    # Loyalty configuration (if enabled):
    # {
    #   "program_name": "Paradise Rewards",
    #   "earning_rate_rupees": 100,
    #   "earning_rate_points": 10,
    #   "redemption_points": 100,
    #   "redemption_rupees": 50,
    #   "min_redemption_points": 100
    # }
    
    # ============================================
    # ============================================
    # RELATIONSHIPS
    # ============================================
    vendors = relationship("Vendor", back_populates="restaurant")
    customers = relationship(
        "Customer",
        back_populates="restaurant",
        cascade="all, delete-orphan",
        lazy="dynamic"
    )
    inventory_items = relationship("InventoryItem", back_populates="restaurant")
    waste_logs = relationship("WasteLog", back_populates="restaurant")
    modifier_groups = relationship("ModifierGroup", back_populates="restaurant")
    tables = relationship("Table", back_populates="restaurant")
    floors = relationship("Floor", back_populates="restaurant", cascade="all, delete-orphan")

    saved_by_users = relationship("SavedRestaurant", back_populates="restaurant", cascade="all, delete-orphan")
    
    # Loyalty relationships
    loyalty_transactions = relationship(
        "LoyaltyTransaction",
        back_populates="restaurant",
        cascade="all, delete-orphan",
        lazy="dynamic"
    )
    loyalty_rewards = relationship(
        "LoyaltyReward",
        back_populates="restaurant",
        cascade="all, delete-orphan"
    )
    loyalty_adjustments = relationship(
        "LoyaltyAdjustment",
        back_populates="restaurant",
        cascade="all, delete-orphan"
    )
    # Access: restaurant.loyalty_transactions.all()
    
    # ============================================
    # LOYALTY HELPER METHODS
    # ============================================
    @property
    def has_loyalty_program(self) -> bool:
        """Is loyalty program enabled and configured?"""
        return self.loyalty_enabled and self.loyalty_config is not None
    
    def get_loyalty_config(self, key: str, default: Any = None) -> Any:
        """Get a specific loyalty config value"""
        if not self.loyalty_config:
            return default
        return self.loyalty_config.get(key, default)
    
    def calculate_points_earned(self, order_amount: float) -> int:
        """Calculate points earned for an order amount"""
        if not self.has_loyalty_program:
            return 0
        
        earning_rupees = self.get_loyalty_config("earning_rate_rupees", 100)
        earning_points = self.get_loyalty_config("earning_rate_points", 10)
        
        # Calculate: (order_amount / earning_rupees) * earning_points
        points = int((order_amount / earning_rupees) * earning_points)
        return points
    
    def calculate_discount_value(self, points: int) -> float:
        """Calculate discount value for given points"""
        if not self.has_loyalty_program:
            return 0.0
        
        redemption_points = self.get_loyalty_config("redemption_points", 100)
        redemption_rupees = self.get_loyalty_config("redemption_rupees", 50)
        
        # Calculate: (points / redemption_points) * redemption_rupees
        discount = (points / redemption_points) * redemption_rupees
        return round(discount, 2)
    
    def __repr__(self):
        return f"<Restaurant(name={self.name}, city={self.city})>"
