"""
Base model class with common fields for all models.
"""

from datetime import datetime
from sqlalchemy import Column, DateTime
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.ext.declarative import declarative_base
import uuid

# Create the Base class
Base = declarative_base()


class BaseModel(Base):
    """
    Base model class that includes common fields:
    - id (UUID primary key)
    - created_at (timestamp)
    - updated_at (timestamp)
    
    All models should inherit from this class.
    """
    
    __abstract__ = True
    
    id = Column(
        UUID(as_uuid=True),
        primary_key=True,
        default=uuid.uuid4,
        index=True,
    )
    
    created_at = Column(
        DateTime,
        default=datetime.utcnow,
        nullable=False,
    )
    
    updated_at = Column(
        DateTime,
        default=datetime.utcnow,
        onupdate=datetime.utcnow,
        nullable=False,
    )
    
    def __repr__(self):
        return f"<{self.__class__.__name__}(id={self.id})>"