"""
Customer Payment API Endpoints.
Handles Razorpay payment flow for customer app orders.
"""

from typing import Optional
from uuid import UUID, uuid4
from datetime import datetime
from decimal import Decimal

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from sqlalchemy.orm import selectinload

from app.db.session import get_db
from app.core.dependencies import get_current_user
from app.core.config import settings
from app.core import razorpay_client
from app.models.user import User
from app.models.cart import Cart
from app.models.order import Order, OrderItem
from app.models.payment import Payment
from app.models.restaurant import Restaurant
from app.schemas.payment import (
    CreatePaymentOrderRequest,
    CreatePaymentOrderResponse,
    VerifyPaymentRequest,
    VerifyPaymentResponse,
    PaymentFailedRequest,
    PaymentFailedResponse,
    PaymentStatusResponse,
    PaymentHistoryResponse,
    PaymentHistoryItem,
)

router = APIRouter(prefix="", tags=["Customer Payments"])


# ============================================
# HELPER FUNCTIONS
# ============================================

def generate_order_number() -> str:
    """Generate unique order number."""
    import random
    import string
    timestamp = datetime.utcnow().strftime("%y%m%d")
    random_part = ''.join(random.choices(string.ascii_uppercase + string.digits, k=4))
    return f"ORD-{timestamp}-{random_part}"


def generate_receipt() -> str:
    """Generate receipt ID for Razorpay."""
    import random
    import string
    timestamp = datetime.utcnow().strftime("%Y%m%d%H%M%S")
    random_part = ''.join(random.choices(string.digits, k=4))
    return f"rcpt_{timestamp}_{random_part}"


# ============================================
# CREATE PAYMENT ORDER
# ============================================

@router.post("/create-order", response_model=CreatePaymentOrderResponse)
async def create_payment_order(
    data: CreatePaymentOrderRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """
    Create Razorpay order for cart checkout.
    
    This is called when user clicks 'Place Order' on checkout screen.
    Returns Razorpay order details to open payment modal.
    
    **Requires authentication.**
    """
    
    # Validate Razorpay credentials
    if not settings.RAZORPAY_KEY_ID or not settings.RAZORPAY_KEY_SECRET:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Payment service not configured"
        )
    
    # Get cart with items
    result = await db.execute(
        select(Cart)
        .options(selectinload(Cart.items))
        .where(
            Cart.id == data.cart_id,
            Cart.user_id == current_user.id,
            Cart.status.in_(["in_cart", "sent_to_checkout"])
        )
    )
    cart = result.scalar_one_or_none()
    
    if not cart:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Cart not found or already processed"
        )
    
    if not cart.items or len(cart.items) == 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Cart is empty"
        )
    
    # Get restaurant
    result = await db.execute(
        select(Restaurant).where(Restaurant.id == cart.restaurant_id)
    )
    restaurant = result.scalar_one_or_none()
    
    if not restaurant:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Restaurant not found"
        )
    
    # Calculate amount in paise (1 rupee = 100 paise)
    total_amount = float(cart.total_amount or 0)
    amount_paise = int(total_amount * 100)
    
    if amount_paise < 100:  # Minimum ₹1
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Order amount must be at least ₹1"
        )
    
    # Initialize Razorpay
    razorpay_client.init_razorpay(
        settings.RAZORPAY_KEY_ID,
        settings.RAZORPAY_KEY_SECRET
    )
    
    # Generate receipt
    receipt = generate_receipt()
    
    # Create Razorpay order
    try:
        rz_order = razorpay_client.create_order(
            amount=amount_paise,
            currency="INR",
            receipt=receipt,
            notes={
                "cart_id": str(cart.id),
                "restaurant_id": str(cart.restaurant_id),
                "user_id": str(current_user.id),
                "restaurant_name": restaurant.name,
            }
        )
    except Exception as e:
        print(f"❌ Razorpay order creation failed: {str(e)}")
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"Failed to create payment order: {str(e)}"
        )
    
    # Create payment record in database
    payment = Payment(
        order_id=None,  # Will be set after order creation
        restaurant_id=cart.restaurant_id,
        user_id=current_user.id,
        razorpay_order_id=rz_order["id"],
        amount=Decimal(str(amount_paise)),
        amount_display=Decimal(str(total_amount)),
        currency="INR",
        status="created",
        receipt=receipt,
        customer_name=data.customer_name or current_user.name,
        customer_email=data.customer_email or current_user.email,
        customer_phone=data.customer_phone or current_user.phone,
        notes={
            "cart_id": str(cart.id),
            "restaurant_name": restaurant.name,
        }
    )
    
    db.add(payment)
    await db.commit()
    
    print(f"✅ Razorpay order created: {rz_order['id']} for ₹{total_amount}")
    
    return CreatePaymentOrderResponse(
        success=True,
        order_id=rz_order["id"],
        amount=amount_paise,
        amount_display=total_amount,
        currency="INR",
        key_id=settings.RAZORPAY_KEY_ID,
        cart_id=str(cart.id),
        restaurant_name=restaurant.name,
        prefill={
            "name": data.customer_name or current_user.name,
            "email": data.customer_email or current_user.email,
            "contact": data.customer_phone or current_user.phone,
        },
        notes={
            "cart_id": str(cart.id),
            "restaurant_id": str(cart.restaurant_id),
        }
    )


# ============================================
# VERIFY PAYMENT & CREATE ORDER
# ============================================

@router.post("/verify", response_model=VerifyPaymentResponse)
async def verify_payment_and_create_order(
    data: VerifyPaymentRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """
    Verify Razorpay payment signature and create order.
    
    Called after successful payment in Razorpay modal.
    Verifies the payment, creates the order, and clears the cart.
    
    **Requires authentication.**
    """
    
    # Initialize Razorpay
    razorpay_client.init_razorpay(
        settings.RAZORPAY_KEY_ID,
        settings.RAZORPAY_KEY_SECRET
    )
    
    # Verify signature
    is_valid = razorpay_client.verify_payment_signature(
        data.razorpay_order_id,
        data.razorpay_payment_id,
        data.razorpay_signature
    )
    
    if not is_valid:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid payment signature. Payment verification failed."
        )
    
    # Get payment record
    result = await db.execute(
        select(Payment).where(
            Payment.razorpay_order_id == data.razorpay_order_id,
            Payment.user_id == current_user.id
        )
    )
    payment = result.scalar_one_or_none()
    
    if not payment:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Payment record not found"
        )
    
    # Get cart with items
    result = await db.execute(
        select(Cart)
        .options(selectinload(Cart.items))
        .where(
            Cart.id == data.cart_id,
            Cart.user_id == current_user.id,
            Cart.status.in_(["in_cart", "sent_to_checkout"])
        )
    )
    cart = result.scalar_one_or_none()
    
    if not cart:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Cart not found"
        )
    
    # Fetch payment details from Razorpay
    try:
        rz_payment = razorpay_client.fetch_payment(data.razorpay_payment_id)
        payment_method = rz_payment.get("method", "online")
        payment_method_details = {
            "method": rz_payment.get("method"),
            "bank": rz_payment.get("bank"),
            "wallet": rz_payment.get("wallet"),
            "vpa": rz_payment.get("vpa"),  # UPI ID
            "card_id": rz_payment.get("card_id"),
        }
    except Exception as e:
        print(f"⚠️ Could not fetch payment details: {e}")
        payment_method = "online"
        payment_method_details = {}
    
    # Generate order number
    order_number = generate_order_number()
    
    # Create order
    order = Order(
        restaurant_id=cart.restaurant_id,
        customer_id=current_user.id,
        order_number=order_number,
        order_type=cart.order_type or "delivery",
        order_source="app",
        customer_name=current_user.name,
        customer_phone=current_user.phone,
        delivery_address=data.delivery_address or cart.delivery_address,
        status="pending",
        subtotal=cart.subtotal,
        discount_amount=cart.discount_amount or Decimal("0.00"),
        delivery_charges=cart.delivery_charges or Decimal("0.00"),
        tax_amount=cart.tax_amount or Decimal("0.00"),
        total_amount=cart.total_amount,
        payment_method=payment_method,
        payment_status="paid",
        special_instructions=cart.special_instructions,
    )
    
    db.add(order)
    await db.flush()  # Get order ID
    
    # Create order items from cart items
    for cart_item in cart.items:
        order_item = OrderItem(
            order_id=order.id,
            menu_item_id=cart_item.menu_item_id,
            item_name=cart_item.item_name,
            quantity=cart_item.quantity,
            unit_price=cart_item.unit_price,
            total_price=cart_item.total_price,
            variant=cart_item.variant_name,
            customizations=cart_item.addons,
        )
        db.add(order_item)
    
    # Update payment record
    payment.order_id = order.id
    payment.razorpay_payment_id = data.razorpay_payment_id
    payment.razorpay_signature = data.razorpay_signature
    payment.status = "captured"
    payment.signature_verified = True
    payment.payment_method = payment_method
    payment.payment_method_details = payment_method_details
    payment.captured_at = datetime.utcnow()
    
    # Clear cart (mark as completed)
    cart.status = "converted"
    
    await db.commit()
    
    print(f"✅ Order {order_number} created with payment {data.razorpay_payment_id}")
    
    return VerifyPaymentResponse(
        success=True,
        message="Payment verified and order created successfully",
        order_id=str(order.id),
        order_number=order_number,
        payment_id=data.razorpay_payment_id,
        amount=float(payment.amount_display),
        payment_method=payment_method,
    )


# ============================================
# PAYMENT FAILED
# ============================================

@router.post("/failed", response_model=PaymentFailedResponse)
async def record_failed_payment(
    data: PaymentFailedRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """
    Record failed payment attempt.
    
    Called when payment fails in Razorpay modal.
    
    **Requires authentication.**
    """
    
    # Get payment record
    result = await db.execute(
        select(Payment).where(
            Payment.razorpay_order_id == data.razorpay_order_id,
            Payment.user_id == current_user.id
        )
    )
    payment = result.scalar_one_or_none()
    
    if payment:
        payment.status = "failed"
        payment.error_code = data.error_code
        payment.error_description = data.error_description
        payment.error_reason = data.error_reason
        payment.failed_at = datetime.utcnow()
        await db.commit()
        
        print(f"❌ Payment failed: {data.razorpay_order_id} - {data.error_description}")
    
    return PaymentFailedResponse(
        success=True,
        message="Payment failure recorded"
    )


# ============================================
# PAYMENT STATUS
# ============================================

@router.get("/status/{razorpay_order_id}", response_model=PaymentStatusResponse)
async def get_payment_status(
    razorpay_order_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """
    Get payment status by Razorpay order ID.
    
    **Requires authentication.**
    """
    
    result = await db.execute(
        select(Payment).where(
            Payment.razorpay_order_id == razorpay_order_id,
            Payment.user_id == current_user.id
        )
    )
    payment = result.scalar_one_or_none()
    
    if not payment:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Payment not found"
        )
    
    return PaymentStatusResponse(
        payment_id=payment.id,
        order_id=payment.order_id,
        razorpay_order_id=payment.razorpay_order_id,
        razorpay_payment_id=payment.razorpay_payment_id,
        status=payment.status,
        amount=payment.amount_display,
        currency=payment.currency,
        payment_method=payment.payment_method,
        signature_verified=payment.signature_verified,
        created_at=payment.created_at,
        captured_at=payment.captured_at,
    )


# ============================================
# PAYMENT HISTORY
# ============================================

@router.get("/history", response_model=PaymentHistoryResponse)
async def get_payment_history(
    limit: int = 20,
    offset: int = 0,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """
    Get payment history for current user.
    
    **Requires authentication.**
    """
    
    # Get payments with order details
    result = await db.execute(
        select(Payment)
        .options(selectinload(Payment.order))
        .where(Payment.user_id == current_user.id)
        .order_by(Payment.created_at.desc())
        .offset(offset)
        .limit(limit + 1)  # +1 to check has_more
    )
    payments = result.scalars().all()
    
    has_more = len(payments) > limit
    if has_more:
        payments = payments[:limit]
    
    # Get restaurant names
    restaurant_ids = list(set(p.restaurant_id for p in payments))
    result = await db.execute(
        select(Restaurant).where(Restaurant.id.in_(restaurant_ids))
    )
    restaurants = {r.id: r.name for r in result.scalars().all()}
    
    items = []
    for p in payments:
        items.append(PaymentHistoryItem(
            id=p.id,
            order_id=p.order_id,
            order_number=p.order.order_number if p.order else None,
            amount=p.amount_display,
            currency=p.currency,
            status=p.status,
            payment_method=p.payment_method,
            restaurant_name=restaurants.get(p.restaurant_id),
            created_at=p.created_at,
        ))
    
    return PaymentHistoryResponse(
        payments=items,
        total=len(items),
        has_more=has_more,
    )


# ============================================
# TEST ENDPOINT
# ============================================

@router.get("/test-connection")
async def test_razorpay_connection():
    """
    Test Razorpay connection (public endpoint).
    """
    if not settings.RAZORPAY_KEY_ID or not settings.RAZORPAY_KEY_SECRET:
        return {
            "status": "error",
            "message": "Razorpay credentials not configured",
            "configured": False,
        }
    
    try:
        razorpay_client.init_razorpay(
            settings.RAZORPAY_KEY_ID,
            settings.RAZORPAY_KEY_SECRET
        )
        
        # Test by creating a small order
        test_order = razorpay_client.create_order(100, "INR", "test_connection")
        
        return {
            "status": "success",
            "message": "Razorpay connected successfully",
            "configured": True,
            "mode": "TEST" if "test" in settings.RAZORPAY_KEY_ID else "LIVE",
            "test_order_id": test_order.get("id"),
        }
    except Exception as e:
        return {
            "status": "error",
            "message": f"Razorpay connection failed: {str(e)}",
            "configured": True,
        }