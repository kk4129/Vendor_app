"""
Database package.
Import all models here to register them with SQLAlchemy.
"""

from app.db.base import Base, BaseModel
from app.db.session import get_db, engine, async_session

# Import all models in dependency order
# (models that are referenced by FKs should be imported first)

from app.models.user import User
from app.models.restaurant import Restaurant
from app.models.customer import Customer
from app.models.menu import MenuCategory, MenuItem
from app.models.order import Order, OrderItem
from app.models.loyalty import LoyaltyTransaction
from app.models.inventory import (
    Vendor,
    InventoryItem,
    WasteLog,
    Recipe
)
from app.models.modifier import (
    ModifierGroup,
    Modifier,
    MenuItemModifier
)

__all__ = [
    "Base",
    "BaseModel",
    "get_db",
    "engine",
    "async_session",
    # Models
    "User",
    "Restaurant",
    "Customer",
    "MenuCategory",
    "MenuItem",
    "Order",
    "OrderItem",
    "LoyaltyTransaction",
    "Vendor",
    "InventoryItem",
    "WasteLog",
    "Recipe",
    "ModifierGroup",
    "Modifier",
    "MenuItemModifier",
]