"""
Order endpoints.
Create and manage orders.
"""
from app.models.table_management import Table

from typing import Any, Dict, List, Optional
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
    AddItemsToOrder,
)
from app.schemas.loyalty import LoyaltyEarnRequest
from app.services.order_service import (
    create_order,
    get_restaurant_orders,
    get_order_by_id,
    update_order_status,
    get_customer_orders,
    add_items_to_order,
)
from app.api.v1.endpoints.loyalty import award_loyalty_points
from app.schemas.customer import CustomerSync
from app.api.v1.endpoints.customers import sync_customer_from_order
from datetime import datetime 
from app.models.customer import Customer
from sqlalchemy import select
from sqlalchemy.orm import selectinload
from app.models.order import Order
from app.models.customer import Customer 

router = APIRouter()

@router.post("/", status_code=status.HTTP_201_CREATED)
async def create_new_order(
    data: OrderCreate,
    db: AsyncSession = Depends(get_db)
):
    """Create a new order."""
    
    # Create order
    order = await create_order(data, None, db)
    
    # ========================================
    # SYNC CUSTOMER
    # ========================================
    if data.customer_phone:
        try:
            sync_data = CustomerSync(
                restaurant_id=data.restaurant_id,
                phone=data.customer_phone,
                name=data.customer_name,
                email=None,
                order_type=data.order_type,
                delivery_address=data.delivery_address if data.order_type == "delivery" else None,
                order_amount=data.total_amount
            )
            
            sync_response = await sync_customer_from_order(sync_data, db)
            
            if sync_response.success and sync_response.customer_id:
                order.customer_record_id = sync_response.customer_id
                await db.commit()
                
                # Reload order
                result = await db.execute(
                    select(Order)
                    .options(selectinload(Order.items))
                    .where(Order.id == order.id)
                )
                order = result.scalar_one()
                
                print(f"✅ Customer synced: {sync_response.message}")
        
        except Exception as e:
            print(f"❌ Customer sync error: {str(e)}")
            import traceback
            traceback.print_exc()
    
    # ========================================
    # UPDATE TABLE STATUS (for dine_in orders)
    # ========================================
    if data.order_type == "dine_in" and data.table_id:
        try:
            result = await db.execute(
                select(Table).where(Table.id == data.table_id)
            )
            table = result.scalar_one_or_none()
            
            if table:
                table.status = "occupied"
                table.current_bill = float(data.total_amount)
                table.occupied_since = datetime.utcnow()
                await db.commit()
                print(f"✅ Table {table.number} status updated to occupied")
        
        except Exception as e:
            print(f"❌ Table status update error: {str(e)}")
    
    # ========================================
    # RETURN RESPONSE
    # ========================================
    return {
        "success": True,
        "order_id": str(order.id),
        "order_number": order.order_number,
        "customer_record_id": str(order.customer_record_id) if order.customer_record_id else None,
        "total_amount": float(order.total_amount),
        "items_count": len(order.items) if order.items else 0,
        "items": [
            {
                "id": str(item.id),
                "name": item.item_name,
                "quantity": item.quantity,
                "variant": item.variant,
                "customizations": item.customizations
            }
            for item in (order.items or [])
        ]
    }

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
    """Update order status."""
    
    order = await update_order_status(order_id, data.status, current_user, db)
    
    if not order:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Order not found or you don't have permission"
        )
    
    # ========================================
    # WHEN ORDER COMPLETES
    # ========================================
    if data.status == "completed":
        
        # ========================================
        # 0. UPDATE TABLE STATUS (Make available)
        # ========================================
        if order.table_id:
            try:
                result = await db.execute(
                    select(Table).where(Table.id == order.table_id)
                )
                table = result.scalar_one_or_none()
                
                if table:
                    table.status = "available"
                    table.current_bill = 0
                    table.current_guests = None
                    table.occupied_since = None
                    await db.commit()
                    print(f"✅ Table {table.number} status updated to available")
            
            except Exception as e:
                print(f"❌ Table status update error: {str(e)}")
        
        # ========================================
        # 1. LOYALTY INTEGRATION
        # ========================================
        if order.customer_id:
            try:
                result = await db.execute(
                    select(Restaurant).where(Restaurant.id == order.restaurant_id)
                )
                restaurant = result.scalar_one_or_none()
                
                if restaurant and restaurant.loyalty_enabled:
                    earn_request = LoyaltyEarnRequest(
                        customer_id=order.customer_id,
                        restaurant_id=order.restaurant_id,
                        order_id=order.id,
                        order_amount=order.total_amount
                    )
                    
                    loyalty_response = await award_loyalty_points(earn_request, db)
                    
                    if loyalty_response.success:
                        print(f"✅ Loyalty: Awarded {loyalty_response.points_earned} points")
            
            except Exception as e:
                print(f"❌ Loyalty error: {str(e)}")
        
        # ========================================
        # 2. UPDATE CUSTOMER STATS
        # ========================================
        if order.customer_record_id:
            try:
                # Get customer record from customers table
                result = await db.execute(
                    select(Customer).where(Customer.id == order.customer_record_id)
                )
                customer = result.scalar_one_or_none()
                
                if customer:
                    # Update favorite items
                    items = customer.favorite_items or []
                    
                    for order_item in order.items:
                        # Find if item already exists in favorites
                        existing_item = next(
                            (item for item in items if item.get('name') == order_item.item_name),
                            None
                        )
                        
                        if existing_item:
                            # Increment count
                            existing_item['count'] = existing_item.get('count', 0) + order_item.quantity
                        else:
                            # Add new favorite
                            items.append({
                                'name': order_item.item_name,
                                'count': order_item.quantity,
                                'first_ordered': datetime.utcnow().isoformat()
                            })
                    
                    # Sort by count (most ordered first)
                    items.sort(key=lambda x: x.get('count', 0), reverse=True)
                    customer.favorite_items = items
                    
                    await db.commit()
                    print(f"✅ Customer stats updated for {customer.phone}")
            
            except Exception as e:
                print(f"❌ Customer stats update error: {str(e)}")
    
    return order


@router.post("/{order_id}/add-items", response_model=OrderResponse)
async def add_items(
    order_id: UUID,
    data: AddItemsToOrder,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """Add items to an existing order."""
    
    order = await add_items_to_order(order_id, data.items, current_user, db)
    
    if not order:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Order not found, you don't have permission, or order is already completed/cancelled"
        )
    
    # Update table current_bill if it's a dine_in order
    if order.table_id:
        try:
            result = await db.execute(
                select(Table).where(Table.id == order.table_id)
            )
            table = result.scalar_one_or_none()
            
            if table:
                # Recalculate total bill from all active orders for this table
                orders_result = await db.execute(
                    select(Order)
                    .where(
                        Order.table_id == order.table_id,
                        Order.status.in_(['pending', 'accepted', 'preparing', 'ready'])
                    )
                )
                active_orders = orders_result.scalars().all()
                total_bill = sum(float(o.total_amount) for o in active_orders)
                table.current_bill = total_bill
                await db.commit()
        
        except Exception as e:
            print(f"❌ Table bill update error: {str(e)}")
    
    return order