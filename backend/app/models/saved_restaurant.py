"""
Saved Restaurant Model.

Stores user's saved/favorite restaurants.
"""

from sqlalchemy import Column, Boolean, ForeignKey, UniqueConstraint, Index
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import relationship

from app.db.base import BaseModel


class SavedRestaurant(BaseModel):
    """
    Saved Restaurant model.
    
    Tracks which restaurants a user has saved/favorited.
    
    Inherits from BaseModel:
    - id (UUID primary key)
    - created_at (timestamp)
    - updated_at (timestamp)
    """
    
    __tablename__ = "saved_restaurants"
    
    # Foreign keys
    user_id = Column(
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
    
    # Status
    is_saved = Column(Boolean, default=True, nullable=False)
    
    # Relationships
    user = relationship("User", back_populates="saved_restaurants")
    restaurant = relationship("Restaurant", back_populates="saved_by_users")
    
    # Constraints
    __table_args__ = (
        # Each user can only save a restaurant once
        UniqueConstraint('user_id', 'restaurant_id', name='uq_user_restaurant_saved'),
        # Index for faster lookups
        Index('ix_saved_restaurants_user_saved', 'user_id', 'is_saved'),
    )
    
    def __repr__(self):
        return f"<SavedRestaurant(user_id={self.user_id}, restaurant_id={self.restaurant_id}, is_saved={self.is_saved})>"