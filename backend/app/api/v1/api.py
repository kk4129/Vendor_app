"""
API Router - combines all v1 endpoints.
"""

from fastapi import APIRouter
from app.api.v1.endpoints import auth
from app.api.v1.endpoints import restaurants
from app.api.v1.endpoints import menu
from app.api.v1.endpoints import orders

api_router = APIRouter()

# Include auth endpoints
api_router.include_router(auth.router, prefix="/auth", tags=["authentication"])

# Include restaurant endpoints
api_router.include_router(restaurants.router, prefix="/restaurants", tags=["restaurants"])

# Include menu endpoints
api_router.include_router(menu.router, prefix="/menu", tags=["menu"])

# Include order endpoints
api_router.include_router(orders.router, prefix="/orders", tags=["orders"])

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
            "orders": "/api/v1/orders (POS & order management)"
        }
    }