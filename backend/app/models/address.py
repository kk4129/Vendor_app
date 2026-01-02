"""
User Address Model
Stores multiple delivery addresses per user
"""

import uuid
from datetime import datetime
from sqlalchemy import Column, String, Boolean, DateTime, ForeignKey, Text, Numeric
from sqlalchemy.dialects.postgresql import UUID, ENUM
from sqlalchemy.orm import relationship
import enum

from app.db.base import Base


class AddressType(str, enum.Enum):
    """Address type enum - values must be lowercase to match PostgreSQL"""
    home = "home"
    office = "office"
    other = "other"


class UserAddress(Base):
    """User delivery address model"""
    
    __tablename__ = "user_addresses"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id = Column(UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    
    # Address details
    label = Column(String(50), nullable=False)  # "Home", "Office", custom name
    address_type = Column(
        ENUM('home', 'office', 'other', name='addresstype', create_type=False),
        default='home',
        nullable=False
    )
    
    # Full address components
    full_name = Column(String(100), nullable=True)  # Recipient name if different from user
    phone = Column(String(15), nullable=True)  # Contact number for this address
    
    address_line1 = Column(String(255), nullable=False)  # Street address, building
    address_line2 = Column(String(255), nullable=True)   # Apt, floor, landmark
    city = Column(String(100), nullable=False)
    state = Column(String(100), nullable=False)
    pincode = Column(String(10), nullable=False)
    country = Column(String(50), default="India", nullable=False)
    
    # Geolocation (optional, for distance calculations)
    latitude = Column(Numeric(10, 8), nullable=True)
    longitude = Column(Numeric(11, 8), nullable=True)
    
    # Delivery instructions
    delivery_instructions = Column(Text, nullable=True)  # "Ring doorbell", "Leave at door"
    
    # Flags
    is_default = Column(Boolean, default=False, nullable=False)
    is_active = Column(Boolean, default=True, nullable=False)
    
    # Timestamps
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow, nullable=False)

    # Relationships
    user = relationship("User", back_populates="addresses")

    def __repr__(self):
        return f"<UserAddress(id={self.id}, user_id={self.user_id}, label={self.label})>"

    @property
    def formatted_address(self) -> str:
        """Returns full formatted address string"""
        parts = [self.address_line1]
        if self.address_line2:
            parts.append(self.address_line2)
        parts.append(f"{self.city}, {self.state} {self.pincode}")
        return ", ".join(parts)