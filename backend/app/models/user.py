"""
User model for authentication.
Stores restaurant owner/staff credentials.
"""

from sqlalchemy import Column, String, Boolean, DateTime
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
    
    def __repr__(self):
        return f"<User(phone={self.phone}, name={self.name})>"