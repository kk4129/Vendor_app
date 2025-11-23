"""
Loyalty Program API Endpoints
"""
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from typing import List
import uuid
from datetime import datetime, timedelta

from app.db.session import get_db
from app.core.dependencies import get_current_user
from app.models.user import User
from app.models.restaurant import Restaurant
from app.models.order import Order
from app.models.loyalty import LoyaltyTransaction
from app.schemas.loyalty import (
    LoyaltyConfigUpdate,
    LoyaltyConfigResponse,
    LoyaltyBalanceResponse,
    LoyaltyTransactionResponse,
    LoyaltyRedeemRequest,
    LoyaltyRedeemResponse,
    LoyaltyEarnRequest,
    LoyaltyEarnResponse
)

router = APIRouter(prefix="/loyalty", tags=["loyalty"])


# ============================================
# RESTAURANT CONFIGURATION ENDPOINTS
# ============================================

@router.put("/restaurants/{restaurant_id}/config", response_model=LoyaltyConfigResponse)
async def update_loyalty_config(
    restaurant_id: uuid.UUID,
    config: LoyaltyConfigUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    # Get restaurant
    result = await db.execute(
        select(Restaurant).where(Restaurant.id == restaurant_id)
    )
    restaurant = result.scalar_one_or_none()
    
    if not restaurant:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Restaurant not found"
        )
    
    # Check ownership
    if restaurant.owner_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You don't own this restaurant"
        )
    
    # Update loyalty config
    restaurant.loyalty_enabled = True
    restaurant.loyalty_config = {
        "program_name": config.program_name,
        "earning_rate_rupees": config.earning_rate_rupees,
        "earning_rate_points": config.earning_rate_points,
        "redemption_points": config.redemption_points,
        "redemption_rupees": config.redemption_rupees,
        "min_redemption_points": config.min_redemption_points
    }
    
    await db.commit()
    await db.refresh(restaurant)
    
    return LoyaltyConfigResponse(
        loyalty_enabled=restaurant.loyalty_enabled,
        program_name=config.program_name,
        earning_rate_rupees=config.earning_rate_rupees,
        earning_rate_points=config.earning_rate_points,
        redemption_points=config.redemption_points,
        redemption_rupees=config.redemption_rupees,
        min_redemption_points=config.min_redemption_points
    )


@router.get("/restaurants/{restaurant_id}/config", response_model=LoyaltyConfigResponse)
async def get_loyalty_config(
    restaurant_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    result = await db.execute(
        select(Restaurant).where(Restaurant.id == restaurant_id)
    )
    restaurant = result.scalar_one_or_none()
    
    if not restaurant:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Restaurant not found"
        )
    
    if not restaurant.loyalty_enabled or not restaurant.loyalty_config:
        return LoyaltyConfigResponse(
            loyalty_enabled=False
        )
    
    config = restaurant.loyalty_config
    return LoyaltyConfigResponse(
        loyalty_enabled=True,
        program_name=config.get("program_name"),
        earning_rate_rupees=config.get("earning_rate_rupees"),
        earning_rate_points=config.get("earning_rate_points"),
        redemption_points=config.get("redemption_points"),
        redemption_rupees=config.get("redemption_rupees"),
        min_redemption_points=config.get("min_redemption_points")
    )


@router.delete("/restaurants/{restaurant_id}/config")
async def disable_loyalty_program(
    restaurant_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    result = await db.execute(
        select(Restaurant).where(Restaurant.id == restaurant_id)
    )
    restaurant = result.scalar_one_or_none()
    
    if not restaurant:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Restaurant not found"
        )
    
    if restaurant.owner_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You don't own this restaurant"
        )
    
    restaurant.loyalty_enabled = False
    await db.commit()
    
    return {
        "message": "Loyalty program disabled",
        "loyalty_enabled": False
    }


# ============================================
# CUSTOMER BALANCE ENDPOINTS
# ============================================

@router.get("/me", response_model=LoyaltyBalanceResponse)
async def get_my_loyalty_balance(
    restaurant_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    # Get restaurant (to calculate discount value)
    result = await db.execute(
        select(Restaurant).where(Restaurant.id == restaurant_id)
    )
    restaurant = result.scalar_one_or_none()
    
    if not restaurant:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Restaurant not found"
        )
    
    if not restaurant.loyalty_enabled:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Loyalty program not enabled for this restaurant"
        )
    
    # Calculate discount value based on current points
    discount_value = restaurant.calculate_discount_value(current_user.loyalty_points)
    
    return LoyaltyBalanceResponse(
        customer_id=current_user.id,
        loyalty_points=current_user.loyalty_points,
        discount_value=discount_value,
        last_order_date=current_user.last_order_date,
        days_since_last_order=current_user.days_since_last_order,
        is_active=current_user.is_loyalty_active
    )


@router.get("/me/transactions", response_model=List[LoyaltyTransactionResponse])
async def get_my_transactions(
    restaurant_id: uuid.UUID,
    limit: int = 50,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    # Limit to max 100
    if limit > 100:
        limit = 100
    
    # Get transactions
    result = await db.execute(
        select(LoyaltyTransaction)
        .where(
            LoyaltyTransaction.customer_id == current_user.id,
            LoyaltyTransaction.restaurant_id == restaurant_id
        )
        .order_by(LoyaltyTransaction.created_at.desc())
        .limit(limit)
    )
    transactions = result.scalars().all()
    
    return [
        LoyaltyTransactionResponse(
            id=t.id,
            transaction_type=t.transaction_type,
            points=t.points,
            balance_after=t.balance_after,
            description=t.description,
            created_at=t.created_at,
            order_id=t.order_id
        )
        for t in transactions
    ]


# ============================================
# POINTS EARNING ENDPOINT (System-Triggered)
# ============================================

@router.post("/earn", response_model=LoyaltyEarnResponse)
async def award_loyalty_points(
    earn_request: LoyaltyEarnRequest,
    db: AsyncSession = Depends(get_db)
):
    # Get restaurant
    result = await db.execute(
        select(Restaurant).where(Restaurant.id == earn_request.restaurant_id)
    )
    restaurant = result.scalar_one_or_none()
    
    if not restaurant:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Restaurant not found"
        )
    
    # Check if loyalty enabled
    if not restaurant.loyalty_enabled:
        return LoyaltyEarnResponse(
            success=False,
            points_earned=0,
            new_balance=0,
            transaction_id=uuid.uuid4(),
            message="Loyalty program not enabled"
        )
    
    # Get customer
    result = await db.execute(
        select(User).where(User.id == earn_request.customer_id)
    )
    customer = result.scalar_one_or_none()
    
    if not customer:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Customer not found"
        )
    
    # Calculate points earned
    points_earned = restaurant.calculate_points_earned(float(earn_request.order_amount))
    
    if points_earned <= 0:
        return LoyaltyEarnResponse(
            success=False,
            points_earned=0,
            new_balance=customer.loyalty_points,
            transaction_id=uuid.uuid4(),
            message="Order amount too low to earn points"
        )
    
    # Update customer balance
    customer.loyalty_points += points_earned
    customer.last_order_date = datetime.utcnow()
    
    # Create transaction record
    transaction = LoyaltyTransaction(
        customer_id=customer.id,
        restaurant_id=restaurant.id,
        order_id=earn_request.order_id,
        transaction_type="earn",
        points=points_earned,
        balance_after=customer.loyalty_points,
        description=f"Earned from order (₹{earn_request.order_amount})"
    )
    db.add(transaction)
    
    await db.commit()
    await db.refresh(transaction)
    
    # Calculate discount value for message
    discount_value = restaurant.calculate_discount_value(customer.loyalty_points)
    
    return LoyaltyEarnResponse(
        success=True,
        points_earned=points_earned,
        new_balance=customer.loyalty_points,
        transaction_id=transaction.id,
        message=f"Earned {points_earned} points! Total: {customer.loyalty_points} points (₹{discount_value:.0f} off)"
    )


# ============================================
# POINTS REDEMPTION ENDPOINT (POS)
# ============================================

@router.post("/redeem", response_model=LoyaltyRedeemResponse)
async def redeem_loyalty_points(
    redeem_request: LoyaltyRedeemRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    # Get restaurant
    result = await db.execute(
        select(Restaurant).where(Restaurant.id == redeem_request.restaurant_id)
    )
    restaurant = result.scalar_one_or_none()
    
    if not restaurant:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Restaurant not found"
        )
    
    # Check if loyalty enabled
    if not restaurant.loyalty_enabled:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Loyalty program not enabled for this restaurant"
        )
    
    # Get customer
    result = await db.execute(
        select(User).where(User.id == redeem_request.customer_id)
    )
    customer = result.scalar_one_or_none()
    
    if not customer:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Customer not found"
        )
    
    # Validation 1: Customer has enough points
    if customer.loyalty_points < redeem_request.points_to_redeem:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Insufficient points. Customer has {customer.loyalty_points} points, trying to redeem {redeem_request.points_to_redeem}"
        )
    
    # Validation 2: Meets minimum redemption
    min_redemption = restaurant.get_loyalty_config("min_redemption_points", 100)
    if redeem_request.points_to_redeem < min_redemption:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Minimum redemption is {min_redemption} points"
        )
    
    # Calculate discount value
    discount_value = restaurant.calculate_discount_value(redeem_request.points_to_redeem)
    
    # Validation 3: Cannot exceed order value
    if discount_value > float(redeem_request.order_total):
        max_points = int((float(redeem_request.order_total) / restaurant.get_loyalty_config("redemption_rupees", 50)) * restaurant.get_loyalty_config("redemption_points", 100))
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Discount (₹{discount_value:.2f}) exceeds order total (₹{redeem_request.order_total}). Maximum {max_points} points can be redeemed for this order."
        )
    
    # Deduct points from customer
    customer.loyalty_points -= redeem_request.points_to_redeem
    
    # Create transaction record
    transaction = LoyaltyTransaction(
        customer_id=customer.id,
        restaurant_id=restaurant.id,
        order_id=redeem_request.order_id,
        transaction_type="redeem",
        points=-redeem_request.points_to_redeem,
        balance_after=customer.loyalty_points,
        description=f"Redeemed for ₹{discount_value:.2f} off"
    )
    db.add(transaction)
    
    await db.commit()
    await db.refresh(transaction)
    
    return LoyaltyRedeemResponse(
        success=True,
        points_redeemed=redeem_request.points_to_redeem,
        discount_value=discount_value,
        new_balance=customer.loyalty_points,
        transaction_id=transaction.id,
        message=f"Redeemed {redeem_request.points_to_redeem} points for ₹{discount_value:.0f} off! Remaining: {customer.loyalty_points} points"
    )
