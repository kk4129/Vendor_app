"""
Restaurant model.
Stores restaurant business information.
"""

from sqlalchemy import Column, String, Text, Boolean, JSON, ForeignKey
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import relationship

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
    
        # Add these relationships to Restaurant model
    vendors = relationship("Vendor", back_populates="restaurant")
    inventory_items = relationship("InventoryItem", back_populates="restaurant")
    waste_logs = relationship("WasteLog", back_populates="restaurant")
    modifier_groups = relationship("ModifierGroup", back_populates="restaurant")
    # Add this with other relationships
    tables = relationship("Table", back_populates="restaurant")
    def __repr__(self):
        return f"<Restaurant(name={self.name}, city={self.city})>"