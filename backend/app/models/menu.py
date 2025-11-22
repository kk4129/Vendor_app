"""
Menu models.
Menu categories and items.
"""

from sqlalchemy import Column, String, Text, Boolean, Integer, Numeric, JSON, ForeignKey
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import relationship

from app.db.base import BaseModel


class MenuCategory(BaseModel):
    """
    Menu category (e.g., Starters, Main Course, Desserts).
    """
    
    __tablename__ = "menu_categories"
    
    # Restaurant reference
    restaurant_id = Column(
        UUID(as_uuid=True),
        ForeignKey("restaurants.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    
    # Category details
    name = Column(String(255), nullable=False)
    display_order = Column(Integer, default=0)
    is_active = Column(Boolean, default=True, nullable=False)
    
    def __repr__(self):
        return f"<MenuCategory(name={self.name})>"


class MenuItem(BaseModel):
    """
    Menu item (e.g., Paneer Tikka, Chicken Biryani).
    """
    
    __tablename__ = "menu_items"
    
    # Restaurant and category reference
    restaurant_id = Column(
        UUID(as_uuid=True),
        ForeignKey("restaurants.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    
    category_id = Column(
        UUID(as_uuid=True),
        ForeignKey("menu_categories.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    
    # Item details
    name = Column(String(255), nullable=False, index=True)
    description = Column(Text, nullable=True)
    image_url = Column(Text, nullable=True)
    
    # Pricing
    base_price = Column(Numeric(10, 2), nullable=True, comment="Base price if no variants")
    
    # Item properties
    type = Column(
        String(20),
        nullable=True,
        comment="veg, non_veg, egg"
    )
    spice_level = Column(Integer, nullable=True, comment="1-5 scale")
    
    # Status
    is_available = Column(Boolean, default=True, nullable=False)
    is_bestseller = Column(Boolean, default=False, nullable=False)
    
    # Display
    display_order = Column(Integer, default=0)
    
    # Variants (JSON array)
    variants = Column(
        JSON,
        nullable=True,
        comment="Array of variants: [{name: 'Half', price: 100}, {name: 'Full', price: 180}]"
    )
    
    # Add-ons (JSON array)
    addons = Column(
        JSON,
        nullable=True,
        comment="Array of add-ons: [{name: 'Extra Cheese', price: 30}]"
    )
        # Add these relationships to MenuItem model
    recipes = relationship("Recipe", back_populates="menu_item")
    modifier_links = relationship("MenuItemModifier", back_populates="menu_item")
        
    def __repr__(self):
        return f"<MenuItem(name={self.name}, price={self.base_price})>"