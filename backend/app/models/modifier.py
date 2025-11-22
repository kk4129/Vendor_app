"""
Modifier Models for ShopInStreet Backend
SQLAlchemy ORM models for modifier groups and choices
"""
from sqlalchemy import Column, String, Integer, DECIMAL, ForeignKey, TIMESTAMP, Boolean
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
import uuid

from app.db.base import BaseModel


class ModifierGroup(BaseModel):
    """Modifier groups table (e.g., "Cup Size", "Salad Dressing")"""
    __tablename__ = "modifier_groups"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    restaurant_id = Column(UUID(as_uuid=True), ForeignKey("restaurants.id", ondelete="CASCADE"), nullable=False)
    name = Column(String(255), nullable=False)
    type = Column(String(20), nullable=False)  # 'forced' or 'optional'
    min_selections = Column(Integer, server_default="0", nullable=False)
    max_selections = Column(Integer, server_default="1", nullable=False)
    display_order = Column(Integer, server_default="0", nullable=False)
    created_at = Column(TIMESTAMP, server_default=func.now(), nullable=False)

    # Relationships
    restaurant = relationship("Restaurant", back_populates="modifier_groups")
    modifiers = relationship("Modifier", back_populates="modifier_group", cascade="all, delete-orphan")
    menu_item_links = relationship("MenuItemModifier", back_populates="modifier_group", cascade="all, delete-orphan")

    @property
    def is_forced(self):
        """Check if this is a forced modifier group"""
        return self.type == "forced"

    @property
    def is_optional(self):
        """Check if this is an optional modifier group"""
        return self.type == "optional"


class Modifier(BaseModel):
    """Individual modifiers/choices (e.g., "Small", "Medium", "Large")"""
    __tablename__ = "modifiers"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    modifier_group_id = Column(UUID(as_uuid=True), ForeignKey("modifier_groups.id", ondelete="CASCADE"), nullable=False)
    name = Column(String(255), nullable=False)
    price = Column(DECIMAL(10, 2), server_default="0.00", nullable=False)
    display_order = Column(Integer, server_default="0", nullable=False)
    is_available = Column(Boolean, server_default="true", nullable=False)
    created_at = Column(TIMESTAMP, server_default=func.now(), nullable=False)

    # Relationships
    modifier_group = relationship("ModifierGroup", back_populates="modifiers")

    @property
    def has_price(self):
        """Check if modifier has additional price"""
        return self.price > 0


class MenuItemModifier(BaseModel):
    """Junction table linking menu items to modifier groups"""
    __tablename__ = "menu_item_modifiers"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    menu_item_id = Column(UUID(as_uuid=True), ForeignKey("menu_items.id", ondelete="CASCADE"), nullable=False)
    modifier_group_id = Column(UUID(as_uuid=True), ForeignKey("modifier_groups.id", ondelete="CASCADE"), nullable=False)
    created_at = Column(TIMESTAMP, server_default=func.now(), nullable=False)

    # Relationships
    menu_item = relationship("MenuItem", back_populates="modifier_links")
    modifier_group = relationship("ModifierGroup", back_populates="menu_item_links")