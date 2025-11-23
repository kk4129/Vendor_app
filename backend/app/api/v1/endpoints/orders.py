"""
Order endpoints.
Create and manage orders.
"""

from typing import List, Optional
from uuid import UUID
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from app.db.session import get_db
from app.core.dependencies import get_current_user
from app.models.user import User
from app.models.restaurant import Restaurant
from app.schemas.order import (
    OrderCreate,
    OrderResponse,
    OrderStatusUpdate,
)
from app.schemas.loyalty import LoyaltyEarnRequest
from app.services.order_service import (
    create_order,
    get_restaurant_orders,
    get_order_by_id,
    update_order_status,
    get_customer_orders,
)
from app.api.v1.endpoints.loyalty import award_loyalty_points


router = APIRouter()


@router.post("/", response_model=OrderResponse, status_code=status.HTTP_201_CREATED)
async def create_new_order(
    data: OrderCreate,
    db: AsyncSession = Depends(get_db)
):
    """
    Create a new order.
    
    **Authentication optional** - can create guest orders.
    
    Example:
`json
    {
      "restaurant_id": "uuid",
      "order_type": "dine_in",
      "order_source": "pos",
      "table_number": 5,
      "items": [
        {
          "menu_item_id": "uuid",
          "item_name": "Chicken Biryani",
          "quantity": 2,
          "unit_price": 200,
          "variant": "Full"
        }
      ],
      "subtotal": 400,
      "tax_amount": 72,
      "total_amount": 472,
      "payment_method": "cash"
    }
`
    """
    order = await create_order(data, None, db)
    return order


@router.get("/restaurant/{restaurant_id}", response_model=List[OrderResponse])
async def get_orders_for_restaurant(
    restaurant_id: UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """
    Get all orders for a restaurant.
    
    **Requires authentication** and restaurant ownership.
    
    Returns orders sorted by most recent first.
    """
    orders = await get_restaurant_orders(restaurant_id, current_user, db)
    return orders


@router.get("/my-orders", response_model=List[OrderResponse])
async def get_my_orders(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """
    Get all orders placed by current user.
    
    **Requires authentication.**
    
    Returns your order history.
    """
    orders = await get_customer_orders(current_user, db)
    return orders


@router.get("/{order_id}", response_model=OrderResponse)
async def get_order(
    order_id: UUID,
    db: AsyncSession = Depends(get_db)
):
    """
    Get order by ID.
    
    **Public endpoint** - no authentication required.
    """
    order = await get_order_by_id(order_id, db)
    
    if not order:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Order not found"
        )
    
    return order


@router.put("/{order_id}/status", response_model=OrderResponse)
async def update_status(
    order_id: UUID,
    data: OrderStatusUpdate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """
    Update order status.
    
    **Requires authentication** and restaurant ownership.
    
    Status values:
    - pending
    - accepted
    - preparing
    - ready
    - completed (triggers loyalty points award)
    - cancelled
    """
    order = await update_order_status(order_id, data.status, current_user, db)
    
    if not order:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Order not found or you don't have permission"
        )
    
    # LOYALTY INTEGRATION: Award points when order is completed
    if data.status == "completed" and order.customer_id:
        try:
            # Check if restaurant has loyalty enabled
            result = await db.execute(
                select(Restaurant).where(Restaurant.id == order.restaurant_id)
            )
            restaurant = result.scalar_one_or_none()
            
            if restaurant and restaurant.loyalty_enabled:
                # Award loyalty points
                earn_request = LoyaltyEarnRequest(
                    customer_id=order.customer_id,
                    restaurant_id=order.restaurant_id,
                    order_id=order.id,
                    order_amount=order.total_amount
                )
                
                loyalty_response = await award_loyalty_points(earn_request, db)
                
                # Log success (optional)
                if loyalty_response.success:
                    print(f"Loyalty: Awarded {loyalty_response.points_earned} points to customer {order.customer_id}")
        except Exception as e:
            # Don't fail the order if loyalty fails
            print(f"Loyalty error: {str(e)}")
            pass
    
    return order
