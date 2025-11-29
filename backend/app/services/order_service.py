"""
Order service.
Business logic for order management.
"""

from typing import List, Optional
from uuid import UUID
from datetime import datetime
from decimal import Decimal
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from sqlalchemy.orm import selectinload

from app.models.order import Order, OrderItem
from app.models.restaurant import Restaurant
from app.models.user import User
from app.schemas.order import OrderCreate, OrderItemCreate


def generate_order_number() -> str:
    """Generate unique order number."""
    import random
    import string
    timestamp = datetime.now().strftime("%Y%m%d")
    random_suffix = ''.join(random.choices(string.digits, k=4))
    return f"ORD-{timestamp}-{random_suffix}"


async def create_order(
    data: OrderCreate,
    current_user: Optional[User],
    db: AsyncSession
) -> Order:
    """
    Create a new order.
    
    Args:
        data: Order data
        current_user: Current user (can be None for guest orders)
        db: Database session
    
    Returns:
        Created order with items
    """
    # Generate order number
    order_number = generate_order_number()
    
    # Determine customer_id: Use from request body if provided, otherwise use current_user
    customer_id = data.customer_id if data.customer_id else (current_user.id if current_user else None)
    
    # Create order
    order = Order(
        restaurant_id=data.restaurant_id,
        customer_id=customer_id,
        order_number=order_number,
        order_type=data.order_type,
        order_source=data.order_source,
        customer_name=data.customer_name or (current_user.name if current_user else None),
        customer_phone=data.customer_phone or (current_user.phone if current_user else None),
        delivery_address=data.delivery_address,
        table_id=data.table_id,
        table_number=data.table_number,
        status="pending",
        subtotal=data.subtotal,
        discount_amount=data.discount_amount,
        delivery_charges=data.delivery_charges,
        tax_amount=data.tax_amount,
        total_amount=data.total_amount,
        payment_method=data.payment_method,
        special_instructions=data.special_instructions,
    )
    
    db.add(order)
    await db.flush()  # Get order ID
    
    # Create order items
    for item_data in data.items:
        order_item = OrderItem(
            order_id=order.id,
            menu_item_id=item_data.menu_item_id,
            item_name=item_data.item_name,
            quantity=item_data.quantity,
            unit_price=item_data.unit_price,
            total_price=item_data.unit_price * item_data.quantity,
            variant=item_data.variant,
            customizations=item_data.customizations,
        )
        db.add(order_item)
    
    await db.commit()
    
    # ✅ FIX: Load order with items relationship
    result = await db.execute(
        select(Order)
        .options(selectinload(Order.items))
        .where(Order.id == order.id)
    )
    order = result.scalar_one()  # ✅ CHANGED from scalars().first()
    
    return order

async def get_restaurant_orders(
    restaurant_id: UUID,
    owner: User,
    db: AsyncSession
) -> List[Order]:
    """
    Get all orders for a restaurant.
    
    Args:
        restaurant_id: Restaurant UUID
        owner: Restaurant owner (to verify ownership)
        db: Database session
    
    Returns:
        List of orders with items
    """
    # Verify ownership
    result = await db.execute(
        select(Restaurant).where(
            Restaurant.id == restaurant_id,
            Restaurant.owner_id == owner.id
        )
    )
    restaurant = result.scalars().first()
    
    if not restaurant:
        return []
    
    # Get orders
    result = await db.execute(
        select(Order)
        .options(selectinload(Order.items))
        .where(Order.restaurant_id == restaurant_id)
        .order_by(Order.created_at.desc())
    )
    return result.scalars().all()


async def get_order_by_id(
    order_id: UUID,
    db: AsyncSession
) -> Optional[Order]:
    """Get order by ID with items."""
    result = await db.execute(
        select(Order)
        .options(selectinload(Order.items))
        .where(Order.id == order_id)
    )
    return result.scalars().first()


async def update_order_status(
    order_id: UUID,
    status: str,
    owner: User,
    db: AsyncSession
) -> Optional[Order]:
    """
    Update order status.
    
    Args:
        order_id: Order UUID
        status: New status
        owner: Restaurant owner (to verify ownership)
        db: Database session
    
    Returns:
        Updated order or None
    """
    # Get order
    order = await get_order_by_id(order_id, db)
    
    if not order:
        return None
    
    # Verify ownership
    result = await db.execute(
        select(Restaurant).where(
            Restaurant.id == order.restaurant_id,
            Restaurant.owner_id == owner.id
        )
    )
    restaurant = result.scalars().first()
    
    if not restaurant:
        return None
    
    # Update status
    order.status = status
    
    # Update timestamps
    if status == "accepted" and not order.accepted_at:
        order.accepted_at = datetime.utcnow()
    elif status == "completed" and not order.completed_at:
        order.completed_at = datetime.utcnow()
        order.payment_status = "paid"
    elif status == "cancelled" and not order.cancelled_at:
        order.cancelled_at = datetime.utcnow()
    
    await db.commit()
    await db.refresh(order)
    
    return order


async def get_customer_orders(
    customer: User,
    db: AsyncSession
) -> List[Order]:
    """Get all orders for a customer."""
    result = await db.execute(
        select(Order)
        .options(selectinload(Order.items))
        .where(Order.customer_id == customer.id)
        .order_by(Order.created_at.desc())
    )
    return result.scalars().all()


async def add_items_to_order(
    order_id: UUID,
    items_data: List[OrderItemCreate],
    owner: User,
    db: AsyncSession
) -> Optional[Order]:
    """
    Add items to an existing order.
    
    Args:
        order_id: Order UUID
        items_data: List of OrderItemCreate objects
        owner: Restaurant owner (to verify ownership)
        db: Database session
    
    Returns:
        Updated order or None
    """
    # Get order
    order = await get_order_by_id(order_id, db)
    
    if not order:
        return None
    
    # Verify ownership
    result = await db.execute(
        select(Restaurant).where(
            Restaurant.id == order.restaurant_id,
            Restaurant.owner_id == owner.id
        )
    )
    restaurant = result.scalars().first()
    
    if not restaurant:
        return None
    
    # Check if order is still active (not completed or cancelled)
    if order.status in ['completed', 'cancelled']:
        return None
    
    # Calculate new totals
    new_subtotal = sum(Decimal(str(item.total_price)) for item in items_data)
    new_tax = new_subtotal * Decimal('0.18')  # 18% GST
    new_total = new_subtotal + new_tax
    
    # Add new items
    for item_data in items_data:
        order_item = OrderItem(
            order_id=order.id,
            menu_item_id=item_data.menu_item_id,
            item_name=item_data.item_name,
            quantity=item_data.quantity,
            unit_price=item_data.unit_price,
            total_price=item_data.total_price,
            variant=item_data.variant,
            customizations=item_data.customizations,
        )
        db.add(order_item)
    
    # Update order totals
    order.subtotal = Decimal(str(order.subtotal)) + new_subtotal
    order.tax_amount = Decimal(str(order.tax_amount)) + new_tax
    order.total_amount = Decimal(str(order.total_amount)) + new_total
    
    await db.commit()
    
    # Reload order with items
    result = await db.execute(
        select(Order)
        .options(selectinload(Order.items))
        .where(Order.id == order.id)
    )
    order = result.scalar_one()
    
    return order