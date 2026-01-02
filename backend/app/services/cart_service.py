"""
Cart service.
Business logic for cart operations.
"""

from typing import Optional, List, Tuple
from uuid import UUID
from decimal import Decimal
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, and_, delete
from sqlalchemy.orm import selectinload

from app.models.cart import Cart, CartItem, CartStatus
from app.models.menu import MenuItem
from app.models.restaurant import Restaurant
from app.models.user import User
from app.schemas.cart import (
    AddToCartRequest,
    UpdateCartItemRequest,
    UpdateCartRequest,
    CartAddonSchema,
)


# ============================================
# CONSTANTS
# ============================================

TAX_RATE = Decimal("0.05")  # 5% tax
DEFAULT_DELIVERY_CHARGE = Decimal("30.00")
FREE_DELIVERY_THRESHOLD = Decimal("500.00")


# ============================================
# HELPER FUNCTIONS
# ============================================

def calculate_cart_totals(cart: Cart) -> dict:
    """
    Calculate cart subtotal, tax, delivery charges, and total.
    Returns dict with all calculated values.
    """
    # Calculate subtotal from items
    subtotal = sum(item.total_price for item in cart.items) if cart.items else Decimal("0.00")
    
    # Calculate tax
    tax_amount = (subtotal * TAX_RATE).quantize(Decimal("0.01"))
    
    # Calculate delivery charges
    if cart.order_type == "delivery":
        if subtotal >= FREE_DELIVERY_THRESHOLD:
            delivery_charges = Decimal("0.00")
        else:
            delivery_charges = DEFAULT_DELIVERY_CHARGE
    else:
        delivery_charges = Decimal("0.00")
    
    # Calculate total
    total_amount = subtotal - cart.discount_amount + delivery_charges + tax_amount
    
    return {
        "subtotal": subtotal,
        "tax_amount": tax_amount,
        "delivery_charges": delivery_charges,
        "total_amount": total_amount,
    }


def calculate_item_total(
    unit_price: Decimal,
    quantity: int,
    addons: Optional[List[CartAddonSchema]] = None
) -> Tuple[Decimal, Decimal]:
    """
    Calculate item total price including addons.
    Returns (addons_total, total_price)
    """
    addons_total = Decimal("0.00")
    if addons:
        addons_total = sum(addon.price for addon in addons)
    
    total_price = (unit_price + addons_total) * quantity
    return addons_total, total_price


# ============================================
# CART OPERATIONS
# ============================================

async def get_or_create_cart(
    user_id: UUID,
    restaurant_id: UUID,
    db: AsyncSession
) -> Cart:
    """
    Get existing active cart or create new one.
    User can have only one active cart per restaurant.
    """
    # Look for existing active cart
    result = await db.execute(
        select(Cart)
        .options(selectinload(Cart.items))
        .where(
            and_(
                Cart.user_id == user_id,
                Cart.restaurant_id == restaurant_id,
                Cart.status.in_([CartStatus.IN_CART.value, CartStatus.SENT_TO_CHECKOUT.value])
            )
        )
    )
    cart = result.scalars().first()
    
    if cart:
        return cart
    
    # Create new cart
    cart = Cart(
        user_id=user_id,
        restaurant_id=restaurant_id,
        status=CartStatus.IN_CART.value,
        order_type="delivery",
        subtotal=Decimal("0.00"),
        discount_amount=Decimal("0.00"),
        delivery_charges=Decimal("0.00"),
        tax_amount=Decimal("0.00"),
        total_amount=Decimal("0.00"),
    )
    db.add(cart)
    await db.commit()
    await db.refresh(cart)
    
    return cart


async def get_cart_by_id(
    cart_id: UUID,
    user_id: UUID,
    db: AsyncSession
) -> Optional[Cart]:
    """Get cart by ID, ensuring it belongs to user."""
    result = await db.execute(
        select(Cart)
        .options(
            selectinload(Cart.items),
            selectinload(Cart.restaurant)
        )
        .where(
            and_(
                Cart.id == cart_id,
                Cart.user_id == user_id
            )
        )
    )
    return result.scalars().first()


async def get_active_cart(
    user_id: UUID,
    restaurant_id: UUID,
    db: AsyncSession
) -> Optional[Cart]:
    """Get active cart for user at specific restaurant."""
    result = await db.execute(
        select(Cart)
        .options(
            selectinload(Cart.items),
            selectinload(Cart.restaurant)
        )
        .where(
            and_(
                Cart.user_id == user_id,
                Cart.restaurant_id == restaurant_id,
                Cart.status.in_([CartStatus.IN_CART.value, CartStatus.SENT_TO_CHECKOUT.value])
            )
        )
    )
    return result.scalars().first()


async def get_user_carts(
    user_id: UUID,
    db: AsyncSession,
    status: Optional[str] = None
) -> List[Cart]:
    """Get all carts for a user, optionally filtered by status."""
    query = (
        select(Cart)
        .options(
            selectinload(Cart.items),
            selectinload(Cart.restaurant)
        )
        .where(Cart.user_id == user_id)
    )
    
    if status:
        query = query.where(Cart.status == status)
    else:
        # Default: only active carts
        query = query.where(
            Cart.status.in_([CartStatus.IN_CART.value, CartStatus.SENT_TO_CHECKOUT.value])
        )
    
    query = query.order_by(Cart.updated_at.desc())
    
    result = await db.execute(query)
    carts = result.scalars().all()
    
    # ============================================
    # FIX: Filter out empty carts
    # ============================================
    active_carts = [cart for cart in carts if cart.items and len(cart.items) > 0]
    
    return active_carts

# ============================================
# CART ITEM OPERATIONS
# ============================================

async def add_to_cart(
    user: User,
    data: AddToCartRequest,
    db: AsyncSession
) -> Tuple[Optional[Cart], Optional[CartItem], str]:
    """
    Add item to cart.
    Returns (cart, cart_item, error_message)
    """
    # Get menu item
    result = await db.execute(
        select(MenuItem).where(MenuItem.id == data.menu_item_id)
    )
    menu_item = result.scalars().first()
    
    if not menu_item:
        return None, None, "Menu item not found"
    
    if not menu_item.is_available:
        return None, None, "This item is currently unavailable"
    
    if menu_item.restaurant_id != data.restaurant_id:
        return None, None, "Menu item does not belong to this restaurant"
    
    # Get or create cart
    cart = await get_or_create_cart(user.id, data.restaurant_id, db)
    
    # If cart was sent to checkout, reset to in_cart
    if cart.status == CartStatus.SENT_TO_CHECKOUT.value:
        cart.status = CartStatus.IN_CART.value
    
    # Determine unit price (variant price or base price)
    if data.variant_name and data.variant_price is not None:
        unit_price = data.variant_price
    else:
        unit_price = menu_item.base_price
    
    # Calculate totals
    addons_total, total_price = calculate_item_total(
        unit_price, data.quantity, data.addons
    )
    
    # Check if same item (with same variant and addons) exists
    existing_item = None
    for item in cart.items:
        if (item.menu_item_id == data.menu_item_id and 
            item.variant_name == data.variant_name and
            item.addons == ([a.model_dump() for a in data.addons] if data.addons else None)):
            existing_item = item
            break
    
    if existing_item:
        # Update quantity
        existing_item.quantity += data.quantity
        existing_item.total_price = (
            (existing_item.unit_price + existing_item.addons_total) * existing_item.quantity
        )
        cart_item = existing_item
    else:
        # Create new cart item
        cart_item = CartItem(
            cart_id=cart.id,
            menu_item_id=menu_item.id,
            item_name=menu_item.name,
            item_image_url=menu_item.image_url,
            item_type=menu_item.type,
            quantity=data.quantity,
            unit_price=unit_price,
            total_price=total_price,
            variant_name=data.variant_name,
            variant_price=data.variant_price,
            addons=[a.model_dump() for a in data.addons] if data.addons else None,
            addons_total=addons_total,
            special_instructions=data.special_instructions,
        )
        db.add(cart_item)
        cart.items.append(cart_item)
    
    # Recalculate cart totals
    totals = calculate_cart_totals(cart)
    cart.subtotal = totals["subtotal"]
    cart.tax_amount = totals["tax_amount"]
    cart.delivery_charges = totals["delivery_charges"]
    cart.total_amount = totals["total_amount"]
    
    await db.commit()
    await db.refresh(cart)
    await db.refresh(cart_item)
    
    return cart, cart_item, ""


async def update_cart_item(
    user: User,
    cart_item_id: UUID,
    data: UpdateCartItemRequest,
    db: AsyncSession
) -> Tuple[Optional[Cart], Optional[CartItem], str]:
    """
    Update cart item quantity or remove if quantity is 0.
    Returns (cart, cart_item, error_message)
    
    FIXED: If quantity is 0 and it's the last item, delete the cart.
    """
    # Get cart item with cart
    result = await db.execute(
        select(CartItem)
        .options(selectinload(CartItem.cart).selectinload(Cart.items))
        .where(CartItem.id == cart_item_id)
    )
    cart_item = result.scalars().first()
    
    if not cart_item:
        return None, None, "Cart item not found"
    
    cart = cart_item.cart
    
    # Verify ownership
    if cart.user_id != user.id:
        return None, None, "Not authorized"
    
    # If quantity is 0, remove item
    if data.quantity == 0:
        await db.delete(cart_item)
        cart.items.remove(cart_item)
        
        # ============================================
        # FIX: If cart is now empty, delete it
        # ============================================
        if len(cart.items) == 0:
            await db.delete(cart)
            await db.commit()
            return None, None, ""  # Cart deleted
        
        # Recalculate totals
        totals = calculate_cart_totals(cart)
        cart.subtotal = totals["subtotal"]
        cart.tax_amount = totals["tax_amount"]
        cart.delivery_charges = totals["delivery_charges"]
        cart.total_amount = totals["total_amount"]
        
        await db.commit()
        await db.refresh(cart)
        
        return cart, None, ""
    
    # Update quantity
    cart_item.quantity = data.quantity
    cart_item.total_price = (cart_item.unit_price + cart_item.addons_total) * data.quantity
    
    if data.special_instructions is not None:
        cart_item.special_instructions = data.special_instructions
    
    # Recalculate cart totals
    totals = calculate_cart_totals(cart)
    cart.subtotal = totals["subtotal"]
    cart.tax_amount = totals["tax_amount"]
    cart.delivery_charges = totals["delivery_charges"]
    cart.total_amount = totals["total_amount"]
    
    await db.commit()
    await db.refresh(cart)
    await db.refresh(cart_item)
    
    return cart, cart_item, ""

async def remove_from_cart(
    user: User,
    cart_item_id: UUID,
    db: AsyncSession
) -> Tuple[Optional[Cart], str]:
    """
    Remove item from cart.
    Returns (cart, error_message)
    """
    return await update_cart_item(
        user,
        cart_item_id,
        UpdateCartItemRequest(quantity=0),
        db
    )


async def clear_cart(
    user: User,
    cart_id: UUID,
    db: AsyncSession
) -> Tuple[int, str]:
    """
    Clear all items from cart AND delete the cart record.
    Returns (items_removed, error_message)
    
    FIXED: Now deletes the cart record itself to prevent empty cart cards.
    """
    cart = await get_cart_by_id(cart_id, user.id, db)
    
    if not cart:
        return 0, "Cart not found"
    
    items_count = len(cart.items)
    
    # Delete all items
    await db.execute(
        delete(CartItem).where(CartItem.cart_id == cart_id)
    )
    
    # ============================================
    # FIX: Delete the cart record itself
    # (Previously we just reset totals to 0)
    # ============================================
    await db.delete(cart)
    await db.commit()
    
    return items_count, ""

# ============================================
# CART UPDATE OPERATIONS
# ============================================

async def update_cart(
    user: User,
    cart_id: UUID,
    data: UpdateCartRequest,
    db: AsyncSession
) -> Tuple[Optional[Cart], str]:
    """
    Update cart details (order type, address, etc.)
    Returns (cart, error_message)
    """
    cart = await get_cart_by_id(cart_id, user.id, db)
    
    if not cart:
        return None, "Cart not found"
    
    # Update fields
    if data.order_type is not None:
        cart.order_type = data.order_type
    
    if data.delivery_address is not None:
        cart.delivery_address = data.delivery_address
    
    if data.delivery_instructions is not None:
        cart.delivery_instructions = data.delivery_instructions
    
    if data.coupon_code is not None:
        cart.coupon_code = data.coupon_code
        # TODO: Validate and apply coupon
    
    if data.special_instructions is not None:
        cart.special_instructions = data.special_instructions
    
    # Recalculate totals (delivery charges may change)
    totals = calculate_cart_totals(cart)
    cart.subtotal = totals["subtotal"]
    cart.tax_amount = totals["tax_amount"]
    cart.delivery_charges = totals["delivery_charges"]
    cart.total_amount = totals["total_amount"]
    
    await db.commit()
    await db.refresh(cart)
    
    return cart, ""


async def send_to_checkout(
    user: User,
    cart_id: UUID,
    order_type: str,
    delivery_address: Optional[str],
    delivery_instructions: Optional[str],
    special_instructions: Optional[str],
    db: AsyncSession
) -> Tuple[Optional[Cart], str]:
    """
    Send cart to checkout - validates and prepares for payment.
    Returns (cart, error_message)
    """
    cart = await get_cart_by_id(cart_id, user.id, db)
    
    if not cart:
        return None, "Cart not found"
    
    if not cart.items:
        return None, "Cart is empty"
    
    # Validate delivery address for delivery orders
    if order_type == "delivery" and not delivery_address:
        return None, "Delivery address is required for delivery orders"
    
    # Update cart
    cart.status = CartStatus.SENT_TO_CHECKOUT.value
    cart.order_type = order_type
    cart.delivery_address = delivery_address
    cart.delivery_instructions = delivery_instructions
    cart.special_instructions = special_instructions
    
    # Recalculate totals
    totals = calculate_cart_totals(cart)
    cart.subtotal = totals["subtotal"]
    cart.tax_amount = totals["tax_amount"]
    cart.delivery_charges = totals["delivery_charges"]
    cart.total_amount = totals["total_amount"]
    
    await db.commit()
    await db.refresh(cart)
    
    return cart, ""


# ============================================
# CART SUMMARY
# ============================================

async def get_cart_count(
    user_id: UUID,
    restaurant_id: Optional[UUID],
    db: AsyncSession
) -> int:
    """Get total items count in active cart(s)."""
    query = (
        select(Cart)
        .options(selectinload(Cart.items))
        .where(
            and_(
                Cart.user_id == user_id,
                Cart.status.in_([CartStatus.IN_CART.value, CartStatus.SENT_TO_CHECKOUT.value])
            )
        )
    )
    
    if restaurant_id:
        query = query.where(Cart.restaurant_id == restaurant_id)
    
    result = await db.execute(query)
    carts = result.scalars().all()
    
    total_count = 0
    for cart in carts:
        total_count += sum(item.quantity for item in cart.items)
    
    return total_count