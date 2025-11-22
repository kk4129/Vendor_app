"""
Inventory Models for ShopInStreet Backend
SQLAlchemy ORM models for inventory management
"""
from sqlalchemy import Column, String, Integer, DECIMAL, Date, ForeignKey, TIMESTAMP, Text, Boolean
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
import uuid

from app.db.base import BaseModel


class Vendor(BaseModel):
    """Vendors/Suppliers table"""
    __tablename__ = "vendors"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    restaurant_id = Column(UUID(as_uuid=True), ForeignKey("restaurants.id", ondelete="CASCADE"), nullable=False)
    name = Column(String(255), nullable=False)
    contact_person = Column(String(255), nullable=True)
    phone = Column(String(15), nullable=True)
    email = Column(String(255), nullable=True)
    address = Column(Text, nullable=True)
    created_at = Column(TIMESTAMP, server_default=func.now(), nullable=False)
    updated_at = Column(TIMESTAMP, server_default=func.now(), onupdate=func.now(), nullable=False)

    # Relationships
    restaurant = relationship("Restaurant", back_populates="vendors")
    # Note: inventory_items use primary_vendor as a string (vendor name), not a foreign key


class InventoryItem(BaseModel):
    """Inventory items table"""
    __tablename__ = "inventory_items"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    restaurant_id = Column(UUID(as_uuid=True), ForeignKey("restaurants.id", ondelete="CASCADE"), nullable=False)
    item_name = Column(String(255), nullable=False)
    primary_vendor = Column(String(255), nullable=True)
    category = Column(String(100), nullable=True)  # Condiments, Dairy, Vegetables
    location = Column(String(100), nullable=True)  # Freezer, Pantry, Fridge A
    
    # Stock tracking
    on_hand_quantity = Column(DECIMAL(10, 3), server_default="0", nullable=False)
    low_stock_alert = Column(DECIMAL(10, 3), nullable=True)
    
    # Costing
    cost_per_unit = Column(DECIMAL(10, 2), nullable=True)
    average_cost = Column(DECIMAL(10, 2), nullable=True)
    
    # Units & Conversion
    purchase_unit = Column(String(50), nullable=True)  # gal, kg, lbs, pieces
    sales_unit = Column(String(50), nullable=True)  # fl oz, g, oz, pieces
    conversion_factor = Column(DECIMAL(10, 6), nullable=True)  # e.g., 1 gal = 128 fl oz
    
    # Additional fields
    sku = Column(String(100), nullable=True)
    bin_number = Column(String(50), nullable=True)
    serial_number = Column(String(100), nullable=True)
    expiry_date = Column(Date, nullable=True)
    
    created_at = Column(TIMESTAMP, server_default=func.now(), nullable=False)
    updated_at = Column(TIMESTAMP, server_default=func.now(), onupdate=func.now(), nullable=False)

    # Relationships
    restaurant = relationship("Restaurant", back_populates="inventory_items")
    waste_logs = relationship("WasteLog", back_populates="inventory_item")
    recipes = relationship("Recipe", back_populates="inventory_item")
    # Note: primary_vendor is a string field, not a foreign key relationship

    @property
    def total_value(self):
        """Calculate total value (quantity * average_cost)"""
        if self.on_hand_quantity and self.average_cost:
            return float(self.on_hand_quantity) * float(self.average_cost)
        return 0.0

    @property
    def is_low_stock(self):
        """Check if stock is below alert level"""
        if self.low_stock_alert and self.on_hand_quantity:
            return self.on_hand_quantity <= self.low_stock_alert
        return False


class WasteLog(BaseModel):
    """Waste tracking table"""
    __tablename__ = "waste_logs"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    restaurant_id = Column(UUID(as_uuid=True), ForeignKey("restaurants.id", ondelete="CASCADE"), nullable=False)
    inventory_item_id = Column(UUID(as_uuid=True), ForeignKey("inventory_items.id", ondelete="SET NULL"), nullable=True)
    quantity = Column(DECIMAL(10, 3), nullable=False)
    waste_value = Column(DECIMAL(10, 2), nullable=False)
    reason = Column(String(100), nullable=True)  # expired, spoiled, burnt, customer_return
    notes = Column(Text, nullable=True)
    logged_at = Column(TIMESTAMP, server_default=func.now(), nullable=False)

    # Relationships
    restaurant = relationship("Restaurant", back_populates="waste_logs")
    inventory_item = relationship("InventoryItem", back_populates="waste_logs")


class Recipe(BaseModel):
    """Recipe table - links inventory items to menu items"""
    __tablename__ = "recipes"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    menu_item_id = Column(UUID(as_uuid=True), ForeignKey("menu_items.id", ondelete="CASCADE"), nullable=False)
    inventory_item_id = Column(UUID(as_uuid=True), ForeignKey("inventory_items.id", ondelete="CASCADE"), nullable=False)
    quantity_per_serving = Column(DECIMAL(10, 3), nullable=False)
    unit = Column(String(50), nullable=False)
    created_at = Column(TIMESTAMP, server_default=func.now(), nullable=False)

    # Relationships
    menu_item = relationship("MenuItem", back_populates="recipes")
    inventory_item = relationship("InventoryItem", back_populates="recipes")