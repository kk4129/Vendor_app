"""
Cart endpoints.
Shopping cart operations.
"""

from typing import List, Optional
from uuid import UUID
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.session import get_db
from app.core.dependencies import get_current_user
from app.models.user import User
from app.schemas.cart import (
    AddToCartRequest,
    AddToCartResponse,
    UpdateCartItemRequest,
    UpdateCartRequest,
    CartResponse,
    CartItemResponse,
    CartSummaryResponse,
    RemoveFromCartResponse,
    ClearCartResponse,
    SendToCheckoutRequest,
    CheckoutResponse,
    CartRestaurantInfo,
)
from app.services.cart_service import (
    get_or_create_cart,
    get_cart_by_id,
    get_active_cart,
    get_user_carts,
    add_to_cart,
    update_cart_item,
    remove_from_cart,
    clear_cart,
    update_cart,
    send_to_checkout,
    get_cart_count,
)


router = APIRouter()


# ============================================
# CART ENDPOINTS
# ============================================

@router.get(
    "/",
    response_model=List[CartResponse],
    summary="Get all active carts",
    tags=["Cart"]
)
async def get_my_carts(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """
    Get all active carts for the current user.
    
    User can have multiple carts (one per restaurant).
    Returns carts with status 'in_cart' or 'sent_to_checkout'.
    
    FIXED: Filters out empty carts.
    """
    carts = await get_user_carts(current_user.id, db)
    
    result = []
    for cart in carts:
        # ============================================
        # FIX: Skip empty carts (safety check)
        # ============================================
        if not cart.items or len(cart.items) == 0:
            continue
            
        cart_response = CartResponse(
            id=cart.id,
            user_id=cart.user_id,
            restaurant_id=cart.restaurant_id,
            restaurant=CartRestaurantInfo(
                id=cart.restaurant.id,
                name=cart.restaurant.name,
                slug=cart.restaurant.slug,
                logo_url=cart.restaurant.logo_url,
                address=cart.restaurant.address,
                city=cart.restaurant.city,
            ) if cart.restaurant else None,
            status=cart.status,
            order_type=cart.order_type,
            delivery_address=cart.delivery_address,
            delivery_instructions=cart.delivery_instructions,
            subtotal=cart.subtotal,
            discount_amount=cart.discount_amount,
            delivery_charges=cart.delivery_charges,
            tax_amount=cart.tax_amount,
            total_amount=cart.total_amount,
            coupon_code=cart.coupon_code,
            special_instructions=cart.special_instructions,
            items=[CartItemResponse.model_validate(item) for item in cart.items],
            items_count=sum(item.quantity for item in cart.items),
            created_at=cart.created_at,
            updated_at=cart.updated_at,
        )
        result.append(cart_response)
    
    return result

@router.get(
    "/restaurant/{restaurant_id}",
    response_model=CartResponse,
    summary="Get cart for restaurant",
    tags=["Cart"]
)
async def get_restaurant_cart(
    restaurant_id: UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """
    Get active cart for a specific restaurant.
    
    Creates a new cart if none exists.
    """
    cart = await get_active_cart(current_user.id, restaurant_id, db)
    
    if not cart:
        # Create new cart
        cart = await get_or_create_cart(current_user.id, restaurant_id, db)
        # Reload with relationships
        cart = await get_active_cart(current_user.id, restaurant_id, db)
    
    return CartResponse(
        id=cart.id,
        user_id=cart.user_id,
        restaurant_id=cart.restaurant_id,
        restaurant=CartRestaurantInfo(
            id=cart.restaurant.id,
            name=cart.restaurant.name,
            slug=cart.restaurant.slug,
            logo_url=cart.restaurant.logo_url,
            address=cart.restaurant.address,
            city=cart.restaurant.city,
        ) if cart.restaurant else None,
        status=cart.status,
        order_type=cart.order_type,
        delivery_address=cart.delivery_address,
        delivery_instructions=cart.delivery_instructions,
        subtotal=cart.subtotal,
        discount_amount=cart.discount_amount,
        delivery_charges=cart.delivery_charges,
        tax_amount=cart.tax_amount,
        total_amount=cart.total_amount,
        coupon_code=cart.coupon_code,
        special_instructions=cart.special_instructions,
        items=[CartItemResponse.model_validate(item) for item in cart.items],
        items_count=sum(item.quantity for item in cart.items),
        created_at=cart.created_at,
        updated_at=cart.updated_at,
    )


@router.get(
    "/{cart_id}",
    response_model=CartResponse,
    summary="Get cart by ID",
    tags=["Cart"]
)
async def get_cart(
    cart_id: UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """Get specific cart by ID."""
    cart = await get_cart_by_id(cart_id, current_user.id, db)
    
    if not cart:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Cart not found"
        )
    
    return CartResponse(
        id=cart.id,
        user_id=cart.user_id,
        restaurant_id=cart.restaurant_id,
        restaurant=CartRestaurantInfo(
            id=cart.restaurant.id,
            name=cart.restaurant.name,
            slug=cart.restaurant.slug,
            logo_url=cart.restaurant.logo_url,
            address=cart.restaurant.address,
            city=cart.restaurant.city,
        ) if cart.restaurant else None,
        status=cart.status,
        order_type=cart.order_type,
        delivery_address=cart.delivery_address,
        delivery_instructions=cart.delivery_instructions,
        subtotal=cart.subtotal,
        discount_amount=cart.discount_amount,
        delivery_charges=cart.delivery_charges,
        tax_amount=cart.tax_amount,
        total_amount=cart.total_amount,
        coupon_code=cart.coupon_code,
        special_instructions=cart.special_instructions,
        items=[CartItemResponse.model_validate(item) for item in cart.items],
        items_count=sum(item.quantity for item in cart.items),
        created_at=cart.created_at,
        updated_at=cart.updated_at,
    )


@router.put(
    "/{cart_id}",
    response_model=CartResponse,
    summary="Update cart",
    tags=["Cart"]
)
async def update_cart_details(
    cart_id: UUID,
    data: UpdateCartRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """
    Update cart details.
    
    - order_type: delivery, takeaway, dine_in
    - delivery_address: Required for delivery
    - coupon_code: Apply promo code
    - special_instructions: Order notes
    """
    cart, error = await update_cart(current_user, cart_id, data, db)
    
    if error:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=error
        )
    
    return CartResponse(
        id=cart.id,
        user_id=cart.user_id,
        restaurant_id=cart.restaurant_id,
        restaurant=CartRestaurantInfo(
            id=cart.restaurant.id,
            name=cart.restaurant.name,
            slug=cart.restaurant.slug,
            logo_url=cart.restaurant.logo_url,
            address=cart.restaurant.address,
            city=cart.restaurant.city,
        ) if cart.restaurant else None,
        status=cart.status,
        order_type=cart.order_type,
        delivery_address=cart.delivery_address,
        delivery_instructions=cart.delivery_instructions,
        subtotal=cart.subtotal,
        discount_amount=cart.discount_amount,
        delivery_charges=cart.delivery_charges,
        tax_amount=cart.tax_amount,
        total_amount=cart.total_amount,
        coupon_code=cart.coupon_code,
        special_instructions=cart.special_instructions,
        items=[CartItemResponse.model_validate(item) for item in cart.items],
        items_count=sum(item.quantity for item in cart.items),
        created_at=cart.created_at,
        updated_at=cart.updated_at,
    )


@router.delete(
    "/{cart_id}",
    response_model=ClearCartResponse,
    summary="Clear cart",
    tags=["Cart"]
)
async def clear_cart_items(
    cart_id: UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """Clear all items from cart."""
    items_removed, error = await clear_cart(current_user, cart_id, db)
    
    if error:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=error
        )
    
    return ClearCartResponse(
        message="Cart cleared successfully",
        items_removed=items_removed
    )


# ============================================
# CART ITEM ENDPOINTS
# ============================================

@router.post(
    "/items",
    response_model=AddToCartResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Add item to cart",
    tags=["Cart Items"]
)
async def add_item_to_cart(
    data: AddToCartRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """
    Add item to cart.
    
    **Request body:**
    - restaurant_id: Restaurant UUID
    - menu_item_id: Menu item UUID
    - quantity: Number of items (default: 1)
    - variant_name: Variant like "Half", "Full" (optional)
    - variant_price: Price of selected variant (optional)
    - addons: List of addons (optional)
    - special_instructions: Item-specific notes (optional)
    
    **Behavior:**
    - Creates cart if none exists for this restaurant
    - If same item (with same variant/addons) exists, increases quantity
    - Automatically recalculates cart totals
    """
    cart, cart_item, error = await add_to_cart(current_user, data, db)
    
    if error:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=error
        )
    
    return AddToCartResponse(
        message=f"Added {cart_item.item_name} to cart",
        cart_id=cart.id,
        item=CartItemResponse.model_validate(cart_item),
        cart_items_count=sum(item.quantity for item in cart.items),
        cart_total=cart.total_amount,
    )


@router.put(
    "/items/{item_id}",
    response_model=Optional[CartResponse],  # <-- FIX: Change to Optional
    summary="Update cart item",
    tags=["Cart Items"]
)
async def update_item_in_cart(
    item_id: UUID,
    data: UpdateCartItemRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """
    Update cart item quantity.
    
    - Set quantity to 0 to remove item
    - Also updates special_instructions if provided
    
    FIXED: Returns null if cart was deleted (last item removed).
    """
    cart, cart_item, error = await update_cart_item(current_user, item_id, data, db)
    
    if error:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=error
        )
    
    # ============================================
    # FIX: Handle case where cart was deleted
    # ============================================
    if cart is None:
        # Cart was deleted because last item was removed
        return None
    
    return CartResponse(
        id=cart.id,
        user_id=cart.user_id,
        restaurant_id=cart.restaurant_id,
        restaurant=CartRestaurantInfo(
            id=cart.restaurant.id,
            name=cart.restaurant.name,
            slug=cart.restaurant.slug,
            logo_url=cart.restaurant.logo_url,
            address=cart.restaurant.address,
            city=cart.restaurant.city,
        ) if cart.restaurant else None,
        status=cart.status,
        order_type=cart.order_type,
        delivery_address=cart.delivery_address,
        delivery_instructions=cart.delivery_instructions,
        subtotal=cart.subtotal,
        discount_amount=cart.discount_amount,
        delivery_charges=cart.delivery_charges,
        tax_amount=cart.tax_amount,
        total_amount=cart.total_amount,
        coupon_code=cart.coupon_code,
        special_instructions=cart.special_instructions,
        items=[CartItemResponse.model_validate(item) for item in cart.items],
        items_count=sum(item.quantity for item in cart.items),
        created_at=cart.created_at,
        updated_at=cart.updated_at,
    )

@router.delete(
    "/items/{item_id}",
    response_model=RemoveFromCartResponse,
    summary="Remove item from cart",
    tags=["Cart Items"]
)
async def remove_item_from_cart(
    item_id: UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """
    Remove item from cart.
    
    FIXED: Handles case where cart is deleted (last item removed).
    """
    cart, error = await remove_from_cart(current_user, item_id, db)
    
    if error:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=error
        )
    
    # ============================================
    # FIX: Handle case where cart was deleted
    # ============================================
    if cart is None:
        # Cart was deleted because it was the last item
        return RemoveFromCartResponse(
            message="Item removed. Cart is now empty.",
            cart_id=None,  # Cart no longer exists
            cart_items_count=0,
            cart_total=Decimal("0.00"),
        )
    
    return RemoveFromCartResponse(
        message="Item removed from cart",
        cart_id=cart.id,
        cart_items_count=sum(item.quantity for item in cart.items),
        cart_total=cart.total_amount,
    )


# ============================================
# CHECKOUT ENDPOINTS
# ============================================

@router.post(
    "/{cart_id}/checkout",
    response_model=CheckoutResponse,
    summary="Send cart to checkout",
    tags=["Checkout"]
)
async def checkout_cart(
    cart_id: UUID,
    data: SendToCheckoutRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """
    Send cart to checkout.
    
    Validates cart and prepares for payment.
    
    **Request body:**
    - order_type: "delivery" or "takeaway"
    - delivery_address: Required for delivery orders
    - delivery_instructions: Optional delivery notes
    - special_instructions: Optional order notes
    """
    cart, error = await send_to_checkout(
        current_user,
        cart_id,
        data.order_type,
        data.delivery_address,
        data.delivery_instructions,
        data.special_instructions,
        db
    )
    
    if error:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=error
        )
    
    return CheckoutResponse(
        cart_id=cart.id,
        status=cart.status,
        order_type=cart.order_type,
        subtotal=cart.subtotal,
        discount_amount=cart.discount_amount,
        delivery_charges=cart.delivery_charges,
        tax_amount=cart.tax_amount,
        total_amount=cart.total_amount,
        message="Cart ready for payment",
    )


# ============================================
# UTILITY ENDPOINTS
# ============================================

@router.get(
    "/count",
    summary="Get cart items count",
    tags=["Cart"]
)
async def get_items_count(
    restaurant_id: Optional[UUID] = Query(default=None),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """
    Get total items count in cart.
    
    - If restaurant_id provided, returns count for that restaurant only
    - Otherwise returns total count across all active carts
    """
    count = await get_cart_count(current_user.id, restaurant_id, db)
    return {"items_count": count}