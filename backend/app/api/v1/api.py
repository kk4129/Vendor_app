"""
API Router - combines all v1 endpoints.
"""

from fastapi import APIRouter
from app.api.v1.endpoints import auth
from app.api.v1.endpoints import restaurants
from app.api.v1.endpoints import menu
from app.api.v1.endpoints import orders
from app.api.v1.endpoints import api_inventory
from app.api.v1.endpoints import api_modifiers
from app.api.v1.endpoints import api_table_management
from app.api.v1.endpoints import loyalty
from app.api.v1.endpoints import customers
from app.api.v1.endpoints import api_analytics
from app.api.v1.endpoints import user
from app.api.v1.endpoints import cart
from app.api.v1.endpoints import address
from app.api.v1.endpoints import customer_payments
from app.api.v1.endpoints import saved_restaurants  
api_router = APIRouter()

# Include auth endpoints
api_router.include_router(auth.router, prefix="/auth", tags=["authentication"])

#Include user endpoints
api_router.include_router(user.router, prefix="/user", tags=["user"])

# Include cart endpoints
api_router.include_router(cart.router, prefix="/cart", tags=["cart"])

# Include address endpoints
api_router.include_router(address.router, prefix="/address", tags=["address"])

# Include payment endpoints
api_router.include_router(customer_payments.router, prefix="/customer/payments", tags=["payments"])

# Include saved restaurants endpoints
api_router.include_router(saved_restaurants.router, prefix="/customer")

# Include restaurant endpoints
api_router.include_router(restaurants.router, prefix="/restaurants", tags=["restaurants"])

# Include menu endpoints
api_router.include_router(menu.router, prefix="/menu", tags=["menu"])

# Include order endpoints
api_router.include_router(orders.router, prefix="/orders", tags=["orders"])

# Include inventory endpoints (FIXED)
api_router.include_router(api_inventory.router, prefix="/inventory", tags=["inventory"])

# Include modifier endpoints (FIXED)
api_router.include_router(api_modifiers.router, prefix="/modifiers", tags=["modifiers"])

# Include table management endpoints
api_router.include_router(api_table_management.router, prefix="/table-management", tags=["table-management"])

# Include loyalty endpoints
api_router.include_router(loyalty.router, tags=["loyalty"])

api_router.include_router(customers.router, prefix="/customers", tags=["customers"])

# Include analytics endpoints
api_router.include_router(api_analytics.router, prefix="/analytics", tags=["analytics"])

# Status endpoint
@api_router.get("/status")
async def api_status():
    """API status check."""
    return {
        "status": "API v1 is running",
        "endpoints": {
            "auth": "/api/v1/auth (OTP login)",
            "restaurants": "/api/v1/restaurants (CRUD)",
            "menu": "/api/v1/menu (categories & items)",
            "orders": "/api/v1/orders (POS & order management)",
            "inventory": "/api/v1/inventory (inventory management)",
            "modifiers": "/api/v1/modifiers (modifier groups & choices)",
            "table-management": "/api/v1/table-management (tables, sessions, reservations)",
            "loyalty": "/api/v1/loyalty (loyalty program)",
            "customers": "/api/v1/customers (customer management)",
            "analytics": "/api/v1/analytics (dashboard analytics)"
        }
    }
