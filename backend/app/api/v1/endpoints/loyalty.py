# backend/app/api/v1/endpoints/loyalty.py
"""
Loyalty Program API Endpoints

Sections:
1. Configuration Endpoints (existing)
2. Customer Balance Endpoints (existing)
3. Points Earning/Redemption Endpoints (existing)
4. Rewards CRUD Endpoints (NEW)
5. Adjustments Endpoints (NEW)
6. Customer Management Endpoints (NEW)
7. Analytics Endpoints (NEW)
8. Transaction Admin Endpoints (NEW)
"""
from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func, and_, or_, case, desc, asc
from sqlalchemy.orm import selectinload
from typing import List, Optional
import uuid
from datetime import datetime, timedelta, date
from decimal import Decimal

from app.db.session import get_db
from app.core.dependencies import get_current_user
from app.models.user import User
from app.models.restaurant import Restaurant
from app.models.order import Order
from app.models.loyalty import LoyaltyTransaction, LoyaltyReward, LoyaltyAdjustment
from app.models.customer import Customer
from app.schemas.loyalty import (
    # Config schemas
    LoyaltyConfigUpdate,
    LoyaltyConfigResponse,
    # Balance schemas
    LoyaltyBalanceResponse,
    # Transaction schemas
    LoyaltyTransactionResponse,
    TransactionListRequest,
    TransactionListResponse,
    # Earn/Redeem schemas
    LoyaltyRedeemRequest,
    LoyaltyRedeemResponse,
    LoyaltyEarnRequest,
    LoyaltyEarnResponse,
    # Reward schemas (NEW)
    RewardCreateRequest,
    RewardUpdateRequest,
    RewardResponse,
    RewardListResponse,
    # Adjustment schemas (NEW)
    AdjustmentCreateRequest,
    AdjustmentResponse,
    AdjustmentListRequest,
    AdjustmentListResponse,
    AdjustmentType,
    AdjustmentReason,
    # Customer schemas (NEW)
    LoyaltyCustomerSummary,
    LoyaltyCustomerDetail,
    CustomerListRequest,
    CustomerListResponse,
    CustomerStatus,
    # Analytics schemas (NEW)
    LoyaltyDashboardKPIs,
    LoyaltyTrendsResponse,
    PointsTrendData,
    TopCustomerResponse,
    LoyaltyAnalyticsSummary,
    # Helper schemas
    LoyaltyMessageResponse,
    BulkAdjustmentRequest,
    BulkAdjustmentResponse,
)

router = APIRouter(prefix="/loyalty", tags=["loyalty"])


# =============================================================================
# HELPER FUNCTIONS
# =============================================================================

def reward_to_response(reward: LoyaltyReward) -> RewardResponse:
    """Convert LoyaltyReward model to RewardResponse schema."""
    return RewardResponse(
        id=reward.id,
        restaurant_id=reward.restaurant_id,
        name=reward.name,
        description=reward.description,
        points_required=reward.points_required,
        reward_type=reward.reward_type,
        reward_value=reward.reward_value,
        menu_item_id=reward.menu_item_id,
        image_url=reward.image_url,
        is_active=reward.is_active,
        is_available=reward.is_available,
        usage_limit=reward.usage_limit,
        usage_count=reward.usage_count,
        remaining_redemptions=reward.remaining_redemptions,
        per_customer_limit=reward.per_customer_limit,
        valid_from=reward.valid_from,
        valid_until=reward.valid_until,
        is_expired=reward.is_expired,
        is_sold_out=reward.is_sold_out,
        display_order=reward.display_order,
        terms_conditions=reward.terms_conditions,
        created_at=reward.created_at,
        updated_at=reward.updated_at
    )


async def get_restaurant_or_404(
    db: AsyncSession,
    restaurant_id: uuid.UUID
) -> Restaurant:
    """Get restaurant by ID or raise 404"""
    result = await db.execute(
        select(Restaurant).where(Restaurant.id == restaurant_id)
    )
    restaurant = result.scalar_one_or_none()
    
    if not restaurant:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Restaurant not found"
        )
    return restaurant


async def verify_restaurant_owner(
    restaurant: Restaurant,
    current_user: User
) -> None:
    """Verify current user owns the restaurant"""
    if restaurant.owner_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You don't own this restaurant"
        )


async def get_customer_or_404(
    db: AsyncSession,
    customer_id: uuid.UUID,
    restaurant_id: uuid.UUID
) -> Customer:
    """Get customer by ID for a specific restaurant"""
    result = await db.execute(
        select(Customer).where(
            Customer.id == customer_id,
            Customer.restaurant_id == restaurant_id
        )
    )
    customer = result.scalar_one_or_none()
    
    if not customer:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Customer not found"
        )
    return customer


def calculate_customer_status(days_since_last_order: int) -> CustomerStatus:
    """Calculate customer loyalty status based on activity"""
    if days_since_last_order <= 30:
        return CustomerStatus.ACTIVE
    elif days_since_last_order <= 60:
        return CustomerStatus.INACTIVE
    else:
        return CustomerStatus.AT_RISK


# =============================================================================
# 1. RESTAURANT CONFIGURATION ENDPOINTS
# =============================================================================

@router.put("/config/{restaurant_id}", response_model=LoyaltyConfigResponse)
async def update_loyalty_config(
    restaurant_id: uuid.UUID,
    config: LoyaltyConfigUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """
    Update loyalty program configuration for a restaurant.
    Only restaurant owner can update.
    """
    restaurant = await get_restaurant_or_404(db, restaurant_id)
    await verify_restaurant_owner(restaurant, current_user)
    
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


@router.get("/config/{restaurant_id}", response_model=LoyaltyConfigResponse)
async def get_loyalty_config(
    restaurant_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Get loyalty program configuration for a restaurant."""
    restaurant = await get_restaurant_or_404(db, restaurant_id)
    
    if not restaurant.loyalty_enabled or not restaurant.loyalty_config:
        return LoyaltyConfigResponse(loyalty_enabled=False)
    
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


@router.delete("/config/{restaurant_id}", response_model=LoyaltyMessageResponse)
async def disable_loyalty_program(
    restaurant_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Disable loyalty program for a restaurant."""
    restaurant = await get_restaurant_or_404(db, restaurant_id)
    await verify_restaurant_owner(restaurant, current_user)
    
    restaurant.loyalty_enabled = False
    await db.commit()
    
    return LoyaltyMessageResponse(
        success=True,
        message="Loyalty program disabled",
        data={"loyalty_enabled": False}
    )


# =============================================================================
# 2. CUSTOMER BALANCE ENDPOINTS
# =============================================================================

@router.get("/balance/{restaurant_id}", response_model=LoyaltyBalanceResponse)
async def get_my_loyalty_balance(
    restaurant_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Get current user's loyalty points balance."""
    restaurant = await get_restaurant_or_404(db, restaurant_id)
    
    if not restaurant.loyalty_enabled:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Loyalty program not enabled for this restaurant"
        )
    
    # Calculate discount value
    discount_value = restaurant.calculate_discount_value(current_user.loyalty_points)
    
    # Calculate days since last order
    days_since = 0
    if current_user.last_order_date:
        days_since = (datetime.utcnow() - current_user.last_order_date).days
    
    return LoyaltyBalanceResponse(
        customer_id=current_user.id,
        loyalty_points=current_user.loyalty_points,
        discount_value=Decimal(str(discount_value)),
        last_order_date=current_user.last_order_date,
        days_since_last_order=days_since,
        is_active=days_since <= 180  # Points expire after 180 days
    )


@router.get("/balance/{restaurant_id}/{customer_id}", response_model=LoyaltyBalanceResponse)
async def get_customer_loyalty_balance(
    restaurant_id: uuid.UUID,
    customer_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Get a specific customer's loyalty balance (admin)."""
    restaurant = await get_restaurant_or_404(db, restaurant_id)
    await verify_restaurant_owner(restaurant, current_user)
    
    customer = await get_customer_or_404(db, customer_id, restaurant_id)
    
    # Calculate discount value
    discount_value = restaurant.calculate_discount_value(customer.loyalty_points)
    
    # Calculate days since last order
    days_since = 0
    if customer.last_order_date:
        days_since = (datetime.utcnow() - customer.last_order_date).days
    
    return LoyaltyBalanceResponse(
        customer_id=customer.id,
        loyalty_points=customer.loyalty_points,
        discount_value=Decimal(str(discount_value)),
        last_order_date=customer.last_order_date,
        days_since_last_order=days_since,
        is_active=days_since <= 180
    )


@router.get("/transactions/me/{restaurant_id}", response_model=List[LoyaltyTransactionResponse])
async def get_my_transactions(
    restaurant_id: uuid.UUID,
    limit: int = Query(default=50, le=100),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Get current user's loyalty transactions."""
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
            customer_id=t.customer_id,
            transaction_type=t.transaction_type,
            points=t.points,
            balance_after=t.balance_after,
            description=t.description,
            created_at=t.created_at,
            order_id=t.order_id,
            reference_id=t.reference_id,
            reference_type=t.reference_type,
            extra_data=t.extra_data
        )
        for t in transactions
    ]


# =============================================================================
# 3. POINTS EARNING/REDEMPTION ENDPOINTS
# =============================================================================

@router.post("/earn", response_model=LoyaltyEarnResponse)
async def award_loyalty_points(
    earn_request: LoyaltyEarnRequest,
    db: AsyncSession = Depends(get_db)
):
    """
    Award loyalty points to a customer (system-triggered after order completion).
    """
    restaurant = await get_restaurant_or_404(db, earn_request.restaurant_id)
    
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
        select(Customer).where(
            Customer.id == earn_request.customer_id,
            Customer.restaurant_id == earn_request.restaurant_id
        )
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
    
    # Create transaction using factory method
    transaction = LoyaltyTransaction.create_earn_transaction(
        customer_id=customer.id,
        restaurant_id=restaurant.id,
        order_id=earn_request.order_id,
        points=points_earned,
        balance_after=customer.loyalty_points,
        order_amount=float(earn_request.order_amount)
    )
    db.add(transaction)
    
    await db.commit()
    await db.refresh(transaction)
    
    discount_value = restaurant.calculate_discount_value(customer.loyalty_points)
    
    return LoyaltyEarnResponse(
        success=True,
        points_earned=points_earned,
        new_balance=customer.loyalty_points,
        transaction_id=transaction.id,
        message=f"Earned {points_earned} points! Total: {customer.loyalty_points} pts (₹{discount_value:.0f} value)"
    )


@router.post("/redeem", response_model=LoyaltyRedeemResponse)
async def redeem_loyalty_points(
    redeem_request: LoyaltyRedeemRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """
    Redeem loyalty points for discount (from POS).
    """
    restaurant = await get_restaurant_or_404(db, redeem_request.restaurant_id)
    
    if not restaurant.loyalty_enabled:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Loyalty program not enabled"
        )
    
    # Get customer
    result = await db.execute(
        select(Customer).where(
            Customer.id == redeem_request.customer_id,
            Customer.restaurant_id == redeem_request.restaurant_id
        )
    )
    customer = result.scalar_one_or_none()
    
    if not customer:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Customer not found"
        )
    
    # Validation 1: Enough points
    if customer.loyalty_points < redeem_request.points_to_redeem:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Insufficient points. Has {customer.loyalty_points}, trying to redeem {redeem_request.points_to_redeem}"
        )
    
    # Validation 2: Minimum redemption
    min_redemption = restaurant.get_loyalty_config("min_redemption_points", 100)
    if redeem_request.points_to_redeem < min_redemption:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Minimum redemption is {min_redemption} points"
        )
    
    # Calculate discount
    discount_value = restaurant.calculate_discount_value(redeem_request.points_to_redeem)
    
    # Validation 3: Cannot exceed order total
    if discount_value > float(redeem_request.order_total):
        redemption_rupees = restaurant.get_loyalty_config("redemption_rupees", 50)
        redemption_points = restaurant.get_loyalty_config("redemption_points", 100)
        max_points = int((float(redeem_request.order_total) / redemption_rupees) * redemption_points)
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Discount (₹{discount_value:.2f}) exceeds order (₹{redeem_request.order_total}). Max {max_points} points."
        )
    
    # Check if redeeming for specific reward
    reward_name = None
    if redeem_request.reward_id:
        result = await db.execute(
            select(LoyaltyReward).where(
                LoyaltyReward.id == redeem_request.reward_id,
                LoyaltyReward.restaurant_id == restaurant.id
            )
        )
        reward = result.scalar_one_or_none()
        if reward and reward.is_available:
            reward_name = reward.name
            reward.increment_usage()
    
    # Deduct points
    customer.loyalty_points -= redeem_request.points_to_redeem
    
    # Create transaction
    transaction = LoyaltyTransaction.create_redeem_transaction(
        customer_id=customer.id,
        restaurant_id=restaurant.id,
        order_id=redeem_request.order_id,
        points=redeem_request.points_to_redeem,
        balance_after=customer.loyalty_points,
        discount_value=discount_value,
        reward_id=redeem_request.reward_id,
        reward_name=reward_name
    )
    db.add(transaction)
    
    await db.commit()
    await db.refresh(transaction)
    
    return LoyaltyRedeemResponse(
        success=True,
        points_redeemed=redeem_request.points_to_redeem,
        discount_value=Decimal(str(discount_value)),
        new_balance=customer.loyalty_points,
        transaction_id=transaction.id,
        message=f"Redeemed {redeem_request.points_to_redeem} pts for ₹{discount_value:.0f} off!",
        reward_name=reward_name
    )


# =============================================================================
# 4. REWARDS CRUD ENDPOINTS (NEW)
# =============================================================================

@router.post("/rewards/{restaurant_id}", response_model=RewardResponse, status_code=status.HTTP_201_CREATED)
async def create_reward(
    restaurant_id: uuid.UUID,
    reward_data: RewardCreateRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Create a new loyalty reward."""
    restaurant = await get_restaurant_or_404(db, restaurant_id)
    await verify_restaurant_owner(restaurant, current_user)
    
    # Create reward
    reward = LoyaltyReward(
        restaurant_id=restaurant_id,
        name=reward_data.name,
        description=reward_data.description,
        points_required=reward_data.points_required,
        reward_type=reward_data.reward_type.value,
        reward_value=reward_data.reward_value.model_dump(exclude_none=True),
        menu_item_id=reward_data.menu_item_id,
        image_url=reward_data.image_url,
        is_active=reward_data.is_active,
        usage_limit=reward_data.usage_limit,
        per_customer_limit=reward_data.per_customer_limit,
        valid_from=reward_data.valid_from,
        valid_until=reward_data.valid_until,
        terms_conditions=reward_data.terms_conditions,
        display_order=reward_data.display_order
    )
    
    db.add(reward)
    await db.commit()
    await db.refresh(reward)
    
    return reward_to_response(reward)


@router.get("/rewards/{restaurant_id}", response_model=RewardListResponse)
async def list_rewards(
    restaurant_id: uuid.UUID,
    include_inactive: bool = Query(default=False),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """List all rewards for a restaurant."""
    restaurant = await get_restaurant_or_404(db, restaurant_id)
    await verify_restaurant_owner(restaurant, current_user)
    
    query = select(LoyaltyReward).where(
        LoyaltyReward.restaurant_id == restaurant_id
    )
    
    if not include_inactive:
        query = query.where(LoyaltyReward.is_active == True)
    
    query = query.order_by(LoyaltyReward.display_order, LoyaltyReward.created_at)
    
    result = await db.execute(query)
    rewards = result.scalars().all()
    
    # Count active/inactive
    active_count = sum(1 for r in rewards if r.is_active)
    inactive_count = len(rewards) - active_count
    
    return RewardListResponse(
        rewards=[reward_to_response(r) for r in rewards],
        total=len(rewards),
        active_count=active_count,
        inactive_count=inactive_count
    )


@router.get("/rewards/{restaurant_id}/{reward_id}", response_model=RewardResponse)
async def get_reward(
    restaurant_id: uuid.UUID,
    reward_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Get a specific reward."""
    restaurant = await get_restaurant_or_404(db, restaurant_id)
    await verify_restaurant_owner(restaurant, current_user)
    
    result = await db.execute(
        select(LoyaltyReward).where(
            LoyaltyReward.id == reward_id,
            LoyaltyReward.restaurant_id == restaurant_id
        )
    )
    reward = result.scalar_one_or_none()
    
    if not reward:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Reward not found"
        )
    
    return reward_to_response(reward)


@router.put("/rewards/{restaurant_id}/{reward_id}", response_model=RewardResponse)
async def update_reward(
    restaurant_id: uuid.UUID,
    reward_id: uuid.UUID,
    reward_data: RewardUpdateRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Update a reward."""
    restaurant = await get_restaurant_or_404(db, restaurant_id)
    await verify_restaurant_owner(restaurant, current_user)
    
    result = await db.execute(
        select(LoyaltyReward).where(
            LoyaltyReward.id == reward_id,
            LoyaltyReward.restaurant_id == restaurant_id
        )
    )
    reward = result.scalar_one_or_none()
    
    if not reward:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Reward not found"
        )
    
    # Update fields
    update_data = reward_data.model_dump(exclude_unset=True)
    
    for field, value in update_data.items():
        if field == "reward_type" and value:
            setattr(reward, field, value.value)
        elif field == "reward_value" and value:
            setattr(reward, field, value.model_dump(exclude_none=True))
        else:
            setattr(reward, field, value)
    
    await db.commit()
    await db.refresh(reward)
    
    return reward_to_response(reward)


@router.delete("/rewards/{restaurant_id}/{reward_id}", response_model=LoyaltyMessageResponse)
async def delete_reward(
    restaurant_id: uuid.UUID,
    reward_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Delete a reward (soft delete by deactivating)."""
    restaurant = await get_restaurant_or_404(db, restaurant_id)
    await verify_restaurant_owner(restaurant, current_user)
    
    result = await db.execute(
        select(LoyaltyReward).where(
            LoyaltyReward.id == reward_id,
            LoyaltyReward.restaurant_id == restaurant_id
        )
    )
    reward = result.scalar_one_or_none()
    
    if not reward:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Reward not found"
        )
    
    # Soft delete
    reward.is_active = False
    await db.commit()
    
    return LoyaltyMessageResponse(
        success=True,
        message=f"Reward '{reward.name}' has been deactivated"
    )


# =============================================================================
# 5. ADJUSTMENTS ENDPOINTS (NEW)
# =============================================================================

@router.post("/adjustments/{restaurant_id}", response_model=AdjustmentResponse, status_code=status.HTTP_201_CREATED)
async def create_adjustment(
    restaurant_id: uuid.UUID,
    adjustment_data: AdjustmentCreateRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Create a manual point adjustment for a customer."""
    restaurant = await get_restaurant_or_404(db, restaurant_id)
    await verify_restaurant_owner(restaurant, current_user)
    
    # Get customer
    customer = await get_customer_or_404(db, adjustment_data.customer_id, restaurant_id)
    
    # Validate deduction doesn't exceed balance
    if adjustment_data.adjustment_type == AdjustmentType.DEDUCT:
        if adjustment_data.points > customer.loyalty_points:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Cannot deduct {adjustment_data.points} points. Customer only has {customer.loyalty_points} points."
            )
    
    balance_before = customer.loyalty_points
    
    # Create adjustment using factory method
    if adjustment_data.adjustment_type == AdjustmentType.ADD:
        adjustment = LoyaltyAdjustment.create_addition(
            customer_id=customer.id,
            restaurant_id=restaurant_id,
            adjusted_by=current_user.id,
            points=adjustment_data.points,
            balance_before=balance_before,
            reason=adjustment_data.reason.value,
            notes=adjustment_data.notes
        )
        customer.loyalty_points += adjustment_data.points
    else:
        adjustment = LoyaltyAdjustment.create_deduction(
            customer_id=customer.id,
            restaurant_id=restaurant_id,
            adjusted_by=current_user.id,
            points=adjustment_data.points,
            balance_before=balance_before,
            reason=adjustment_data.reason.value,
            notes=adjustment_data.notes
        )
        customer.loyalty_points -= adjustment_data.points
    
    db.add(adjustment)
    
    # Also create transaction record
    transaction = LoyaltyTransaction.create_adjustment_transaction(
        customer_id=customer.id,
        restaurant_id=restaurant_id,
        adjustment_id=adjustment.id,
        points=adjustment.signed_points,
        balance_after=customer.loyalty_points,
        reason=adjustment_data.reason.value,
        adjusted_by_name=current_user.name or current_user.phone
    )
    db.add(transaction)
    
    await db.commit()
    await db.refresh(adjustment)
    
    # Get reason display name
    reason_display_map = {
        "customer_complaint": "Customer Complaint Compensation",
        "order_issue": "Order Issue Apology",
        "special_occasion": "Special Occasion Bonus",
        "referral_bonus": "Referral Reward",
        "manual_correction": "Manual Correction",
        "promotional_bonus": "Promotional Bonus",
        "goodwill_gesture": "Goodwill Gesture",
        "system_error_fix": "System Error Fix",
        "other": "Other"
    }
    
    return AdjustmentResponse(
        id=adjustment.id,
        customer_id=adjustment.customer_id,
        restaurant_id=adjustment.restaurant_id,
        adjusted_by=adjustment.adjusted_by,
        adjusted_by_name=current_user.name or current_user.phone,
        adjustment_type=adjustment.adjustment_type,
        points=adjustment.points,
        signed_points=adjustment.signed_points,
        balance_before=adjustment.balance_before,
        balance_after=adjustment.balance_after,
        reason=adjustment.reason,
        reason_display=reason_display_map.get(adjustment.reason, adjustment.reason),
        notes=adjustment.notes,
        created_at=adjustment.created_at,
        customer_name=customer.name,
        customer_phone=customer.phone
    )


@router.get("/adjustments/{restaurant_id}", response_model=AdjustmentListResponse)
async def list_adjustments(
    restaurant_id: uuid.UUID,
    customer_id: Optional[uuid.UUID] = None,
    adjustment_type: Optional[AdjustmentType] = None,
    start_date: Optional[date] = None,
    end_date: Optional[date] = None,
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """List all adjustments for a restaurant with filters."""
    restaurant = await get_restaurant_or_404(db, restaurant_id)
    await verify_restaurant_owner(restaurant, current_user)
    
    # Build query
    query = select(LoyaltyAdjustment).where(
        LoyaltyAdjustment.restaurant_id == restaurant_id
    )
    
    if customer_id:
        query = query.where(LoyaltyAdjustment.customer_id == customer_id)
    
    if adjustment_type:
        query = query.where(LoyaltyAdjustment.adjustment_type == adjustment_type.value)
    
    if start_date:
        query = query.where(LoyaltyAdjustment.created_at >= datetime.combine(start_date, datetime.min.time()))
    
    if end_date:
        query = query.where(LoyaltyAdjustment.created_at <= datetime.combine(end_date, datetime.max.time()))
    
    # Count total
    count_result = await db.execute(
        select(func.count()).select_from(query.subquery())
    )
    total = count_result.scalar()
    
    # Calculate totals
    totals_query = select(
        func.sum(case((LoyaltyAdjustment.adjustment_type == 'add', LoyaltyAdjustment.points), else_=0)).label('total_added'),
        func.sum(case((LoyaltyAdjustment.adjustment_type == 'deduct', LoyaltyAdjustment.points), else_=0)).label('total_deducted')
    ).where(LoyaltyAdjustment.restaurant_id == restaurant_id)
    
    totals_result = await db.execute(totals_query)
    totals = totals_result.first()
    
    # Get paginated results
    offset = (page - 1) * page_size
    query = query.order_by(LoyaltyAdjustment.created_at.desc()).offset(offset).limit(page_size)
    
    result = await db.execute(query)
    adjustments = result.scalars().all()
    
    # Get customer info for each adjustment
    adjustment_responses = []
    for adj in adjustments:
        # Get customer
        cust_result = await db.execute(
            select(Customer).where(Customer.id == adj.customer_id)
        )
        customer = cust_result.scalar_one_or_none()
        
        # Get adjuster name
        adjuster_name = None
        if adj.adjusted_by:
            adjuster_result = await db.execute(
                select(User).where(User.id == adj.adjusted_by)
            )
            adjuster = adjuster_result.scalar_one_or_none()
            if adjuster:
                adjuster_name = adjuster.name or adjuster.phone
        
        adjustment_responses.append(AdjustmentResponse(
            id=adj.id,
            customer_id=adj.customer_id,
            restaurant_id=adj.restaurant_id,
            adjusted_by=adj.adjusted_by,
            adjusted_by_name=adjuster_name,
            adjustment_type=adj.adjustment_type,
            points=adj.points,
            signed_points=adj.signed_points,
            balance_before=adj.balance_before,
            balance_after=adj.balance_after,
            reason=adj.reason,
            notes=adj.notes,
            created_at=adj.created_at,
            customer_name=customer.name if customer else None,
            customer_phone=customer.phone if customer else None
        ))
    
    total_pages = (total + page_size - 1) // page_size
    
    return AdjustmentListResponse(
        adjustments=adjustment_responses,
        total=total,
        page=page,
        page_size=page_size,
        total_pages=total_pages,
        total_added=totals.total_added or 0,
        total_deducted=totals.total_deducted or 0
    )


# =============================================================================
# 6. CUSTOMER MANAGEMENT ENDPOINTS (NEW)
# =============================================================================

@router.get("/customers/{restaurant_id}", response_model=CustomerListResponse)
async def list_loyalty_customers(
    restaurant_id: uuid.UUID,
    search: Optional[str] = None,
    status: Optional[CustomerStatus] = None,
    min_points: Optional[int] = Query(default=None, ge=0),
    max_points: Optional[int] = None,
    sort_by: str = Query(default="loyalty_points", pattern="^(loyalty_points|total_spent|last_order_date|name)$"),
    sort_order: str = Query(default="desc", pattern="^(asc|desc)$"),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """List all customers with loyalty data for a restaurant."""
    restaurant = await get_restaurant_or_404(db, restaurant_id)
    await verify_restaurant_owner(restaurant, current_user)
    
    # Build query
    query = select(Customer).where(Customer.restaurant_id == restaurant_id)
    
    if search:
        query = query.where(
            or_(
                Customer.name.ilike(f"%{search}%"),
                Customer.phone.ilike(f"%{search}%")
            )
        )
    
    if min_points is not None:
        query = query.where(Customer.loyalty_points >= min_points)
    
    if max_points is not None:
        query = query.where(Customer.loyalty_points <= max_points)
    
    # Count total
    count_result = await db.execute(
        select(func.count()).select_from(query.subquery())
    )
    total = count_result.scalar()
    
    # Sorting
    sort_column = getattr(Customer, sort_by, Customer.loyalty_points)
    if sort_order == "desc":
        query = query.order_by(desc(sort_column))
    else:
        query = query.order_by(asc(sort_column))
    
    # Pagination
    offset = (page - 1) * page_size
    query = query.offset(offset).limit(page_size)
    
    result = await db.execute(query)
    customers = result.scalars().all()
    
    # Calculate summary stats
    stats_query = select(
        func.sum(Customer.loyalty_points).label('total_points'),
        func.count().label('total_customers')
    ).where(Customer.restaurant_id == restaurant_id)
    
    stats_result = await db.execute(stats_query)
    stats = stats_result.first()
    
    total_points = stats.total_points or 0
    points_value = restaurant.calculate_discount_value(total_points) if total_points else 0
    
    # Build customer summaries
    customer_summaries = []
    active_count = 0
    at_risk_count = 0
    
    for c in customers:
        days_since = 0
        if c.last_order_date:
            days_since = (datetime.utcnow() - c.last_order_date).days
        
        cust_status = calculate_customer_status(days_since)
        if cust_status == CustomerStatus.ACTIVE:
            active_count += 1
        elif cust_status == CustomerStatus.AT_RISK:
            at_risk_count += 1
        
        # Filter by status if specified
        if status and cust_status != status:
            continue
        
        points_value_cust = restaurant.calculate_discount_value(c.loyalty_points)
        
        customer_summaries.append(LoyaltyCustomerSummary(
            customer_id=c.id,
            name=c.name or "Unknown",
            phone=c.phone,
            email=c.email,
            loyalty_points=c.loyalty_points,
            points_value=Decimal(str(points_value_cust)),
            total_earned=c.total_loyalty_earned or 0,
            total_redeemed=c.total_loyalty_redeemed or 0,
            total_orders=c.total_orders or 0,
            total_spent=Decimal(str(c.total_spent or 0)),
            average_order_value=Decimal(str(c.average_order_value or 0)),
            first_order_date=c.first_order_date,
            last_order_date=c.last_order_date,
            days_since_last_order=days_since,
            status=cust_status
        ))
    
    total_pages = (total + page_size - 1) // page_size
    
    return CustomerListResponse(
        customers=customer_summaries,
        total=total,
        page=page,
        page_size=page_size,
        total_pages=total_pages,
        total_points_outstanding=total_points,
        total_points_value=Decimal(str(points_value)),
        active_customers=active_count,
        at_risk_customers=at_risk_count
    )


@router.get("/customers/{restaurant_id}/{customer_id}", response_model=LoyaltyCustomerDetail)
async def get_loyalty_customer_detail(
    restaurant_id: uuid.UUID,
    customer_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Get detailed loyalty info for a specific customer."""
    restaurant = await get_restaurant_or_404(db, restaurant_id)
    await verify_restaurant_owner(restaurant, current_user)
    
    customer = await get_customer_or_404(db, customer_id, restaurant_id)
    
    # Calculate status
    days_since = 0
    if customer.last_order_date:
        days_since = (datetime.utcnow() - customer.last_order_date).days
    
    cust_status = calculate_customer_status(days_since)
    points_value = restaurant.calculate_discount_value(customer.loyalty_points)
    
    # Get recent transactions
    trans_result = await db.execute(
        select(LoyaltyTransaction)
        .where(
            LoyaltyTransaction.customer_id == customer_id,
            LoyaltyTransaction.restaurant_id == restaurant_id
        )
        .order_by(LoyaltyTransaction.created_at.desc())
        .limit(10)
    )
    transactions = trans_result.scalars().all()
    
    # Get recent adjustments
    adj_result = await db.execute(
        select(LoyaltyAdjustment)
        .where(
            LoyaltyAdjustment.customer_id == customer_id,
            LoyaltyAdjustment.restaurant_id == restaurant_id
        )
        .order_by(LoyaltyAdjustment.created_at.desc())
        .limit(5)
    )
    adjustments = adj_result.scalars().all()
    
    # Count reward redemptions
    redemption_result = await db.execute(
        select(func.count())
        .where(
            LoyaltyTransaction.customer_id == customer_id,
            LoyaltyTransaction.restaurant_id == restaurant_id,
            LoyaltyTransaction.transaction_type == "redeem",
            LoyaltyTransaction.reference_type == "reward"
        )
    )
    rewards_redeemed = redemption_result.scalar() or 0
    
    return LoyaltyCustomerDetail(
        customer_id=customer.id,
        name=customer.name or "Unknown",
        phone=customer.phone,
        email=customer.email,
        loyalty_points=customer.loyalty_points,
        points_value=Decimal(str(points_value)),
        total_earned=customer.total_loyalty_earned or 0,
        total_redeemed=customer.total_loyalty_redeemed or 0,
        total_orders=customer.total_orders or 0,
        total_spent=Decimal(str(customer.total_spent or 0)),
        average_order_value=Decimal(str(customer.average_order_value or 0)),
        first_order_date=customer.first_order_date,
        last_order_date=customer.last_order_date,
        days_since_last_order=days_since,
        status=cust_status,
        recent_transactions=[
            LoyaltyTransactionResponse(
                id=t.id,
                customer_id=t.customer_id,
                transaction_type=t.transaction_type,
                points=t.points,
                balance_after=t.balance_after,
                description=t.description,
                created_at=t.created_at,
                order_id=t.order_id,
                reference_id=t.reference_id,
                reference_type=t.reference_type,
                extra_data=t.extra_data
            )
            for t in transactions
        ],
        recent_adjustments=[
            AdjustmentResponse(
                id=a.id,
                customer_id=a.customer_id,
                restaurant_id=a.restaurant_id,
                adjusted_by=a.adjusted_by,
                adjustment_type=a.adjustment_type,
                points=a.points,
                signed_points=a.signed_points,
                balance_before=a.balance_before,
                balance_after=a.balance_after,
                reason=a.reason,
                notes=a.notes,
                created_at=a.created_at
            )
            for a in adjustments
        ],
        rewards_redeemed=rewards_redeemed
    )


# =============================================================================
# 7. ANALYTICS ENDPOINTS (NEW)
# =============================================================================

@router.get("/analytics/{restaurant_id}/dashboard", response_model=LoyaltyDashboardKPIs)
async def get_loyalty_dashboard(
    restaurant_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Get loyalty program dashboard KPIs."""
    restaurant = await get_restaurant_or_404(db, restaurant_id)
    await verify_restaurant_owner(restaurant, current_user)
    
    now = datetime.utcnow()
    today_start = datetime.combine(now.date(), datetime.min.time())
    week_ago = now - timedelta(days=7)
    two_weeks_ago = now - timedelta(days=14)
    month_start = now.replace(day=1, hour=0, minute=0, second=0, microsecond=0)
    thirty_days_ago = now - timedelta(days=30)
    
    # Total members (customers with any loyalty activity)
    total_members_result = await db.execute(
        select(func.count(func.distinct(Customer.id)))
        .where(
            Customer.restaurant_id == restaurant_id,
            Customer.loyalty_points > 0
        )
    )
    total_members = total_members_result.scalar() or 0
    
    # New members this week
    new_this_week_result = await db.execute(
        select(func.count())
        .where(
            Customer.restaurant_id == restaurant_id,
            Customer.created_at >= week_ago
        )
    )
    new_this_week = new_this_week_result.scalar() or 0
    
    # New members previous week
    new_prev_week_result = await db.execute(
        select(func.count())
        .where(
            Customer.restaurant_id == restaurant_id,
            Customer.created_at >= two_weeks_ago,
            Customer.created_at < week_ago
        )
    )
    new_prev_week = new_prev_week_result.scalar() or 0
    
    # Calculate change percentage
    change_percent = 0.0
    if new_prev_week > 0:
        change_percent = ((new_this_week - new_prev_week) / new_prev_week) * 100
    
    # Total points outstanding
    points_result = await db.execute(
        select(func.sum(Customer.loyalty_points))
        .where(Customer.restaurant_id == restaurant_id)
    )
    total_points = points_result.scalar() or 0
    points_value = restaurant.calculate_discount_value(total_points)
    
    # Redemption stats this month
    redemption_result = await db.execute(
        select(
            func.sum(func.abs(LoyaltyTransaction.points)).label('total_redeemed'),
            func.count().label('redemption_count')
        )
        .where(
            LoyaltyTransaction.restaurant_id == restaurant_id,
            LoyaltyTransaction.transaction_type == "redeem",
            LoyaltyTransaction.created_at >= month_start
        )
    )
    redemption_stats = redemption_result.first()
    total_redeemed_month = redemption_stats.total_redeemed or 0
    redemption_count_month = redemption_stats.redemption_count or 0
    redemption_value_month = restaurant.calculate_discount_value(total_redeemed_month)
    
    # Today's activity
    today_result = await db.execute(
        select(
            func.sum(case((LoyaltyTransaction.points > 0, LoyaltyTransaction.points), else_=0)).label('earned'),
            func.sum(case((LoyaltyTransaction.points < 0, func.abs(LoyaltyTransaction.points)), else_=0)).label('redeemed'),
            func.count().label('transactions')
        )
        .where(
            LoyaltyTransaction.restaurant_id == restaurant_id,
            LoyaltyTransaction.created_at >= today_start
        )
    )
    today_stats = today_result.first()
    
    # Active rate (active in last 30 days / total)
    active_result = await db.execute(
        select(func.count())
        .where(
            Customer.restaurant_id == restaurant_id,
            Customer.last_order_date >= thirty_days_ago
        )
    )
    active_count = active_result.scalar() or 0
    active_rate = (active_count / total_members * 100) if total_members > 0 else 0
    
    # Redemption rate (total redeemed / total earned)
    all_time_result = await db.execute(
        select(
            func.sum(case((LoyaltyTransaction.points > 0, LoyaltyTransaction.points), else_=0)).label('total_earned'),
            func.sum(case((LoyaltyTransaction.points < 0, func.abs(LoyaltyTransaction.points)), else_=0)).label('total_redeemed')
        )
        .where(LoyaltyTransaction.restaurant_id == restaurant_id)
    )
    all_time = all_time_result.first()
    total_earned_all = all_time.total_earned or 0
    total_redeemed_all = all_time.total_redeemed or 0
    redemption_rate = (total_redeemed_all / total_earned_all * 100) if total_earned_all > 0 else 0
    
    return LoyaltyDashboardKPIs(
        total_members=total_members,
        new_members_this_week=new_this_week,
        new_members_change_percent=round(change_percent, 1),
        total_points_outstanding=total_points,
        points_outstanding_value=Decimal(str(points_value)),
        total_redeemed_this_month=total_redeemed_month,
        redemption_value_this_month=Decimal(str(redemption_value_month)),
        redemption_count_this_month=redemption_count_month,
        points_earned_today=today_stats.earned or 0,
        points_redeemed_today=today_stats.redeemed or 0,
        transactions_today=today_stats.transactions or 0,
        active_rate=round(active_rate, 1),
        redemption_rate=round(redemption_rate, 1)
    )


@router.get("/analytics/{restaurant_id}/trends", response_model=LoyaltyTrendsResponse)
async def get_loyalty_trends(
    restaurant_id: uuid.UUID,
    period: str = Query(default="month", pattern="^(week|month|quarter)$"),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Get loyalty points trend data for charts."""
    restaurant = await get_restaurant_or_404(db, restaurant_id)
    await verify_restaurant_owner(restaurant, current_user)
    
    now = datetime.utcnow()
    
    # Determine date range
    if period == "week":
        start_date = now - timedelta(days=7)
    elif period == "month":
        start_date = now - timedelta(days=30)
    else:  # quarter
        start_date = now - timedelta(days=90)
    
    # Get daily aggregates
    result = await db.execute(
        select(
            func.date(LoyaltyTransaction.created_at).label('date'),
            func.sum(case((LoyaltyTransaction.points > 0, LoyaltyTransaction.points), else_=0)).label('earned'),
            func.sum(case((LoyaltyTransaction.points < 0, func.abs(LoyaltyTransaction.points)), else_=0)).label('redeemed')
        )
        .where(
            LoyaltyTransaction.restaurant_id == restaurant_id,
            LoyaltyTransaction.created_at >= start_date
        )
        .group_by(func.date(LoyaltyTransaction.created_at))
        .order_by(func.date(LoyaltyTransaction.created_at))
    )
    
    rows = result.all()
    
    trend_data = []
    total_earned = 0
    total_redeemed = 0
    
    for row in rows:
        earned = row.earned or 0
        redeemed = row.redeemed or 0
        total_earned += earned
        total_redeemed += redeemed
        
        trend_data.append(PointsTrendData(
            date=row.date,
            points_earned=earned,
            points_redeemed=redeemed,
            net_points=earned - redeemed
        ))
    
    return LoyaltyTrendsResponse(
        period=period,
        data=trend_data,
        total_earned=total_earned,
        total_redeemed=total_redeemed,
        net_change=total_earned - total_redeemed
    )


@router.get("/analytics/{restaurant_id}/top-customers", response_model=List[TopCustomerResponse])
async def get_top_customers(
    restaurant_id: uuid.UUID,
    limit: int = Query(default=10, ge=1, le=50),
    by: str = Query(default="points", pattern="^(points|spent|orders)$"),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Get top customers by points, spending, or orders."""
    restaurant = await get_restaurant_or_404(db, restaurant_id)
    await verify_restaurant_owner(restaurant, current_user)
    
    # Determine sort column
    if by == "points":
        sort_col = Customer.loyalty_points
    elif by == "spent":
        sort_col = Customer.total_spent
    else:
        sort_col = Customer.total_orders
    
    result = await db.execute(
        select(Customer)
        .where(Customer.restaurant_id == restaurant_id)
        .order_by(desc(sort_col))
        .limit(limit)
    )
    customers = result.scalars().all()
    
    return [
        TopCustomerResponse(
            rank=idx + 1,
            customer_id=c.id,
            name=c.name or "Unknown",
            phone=c.phone,
            loyalty_points=c.loyalty_points,
            total_spent=Decimal(str(c.total_spent or 0)),
            total_orders=c.total_orders or 0
        )
        for idx, c in enumerate(customers)
    ]


# =============================================================================
# 8. TRANSACTION ADMIN ENDPOINTS (NEW)
# =============================================================================

@router.get("/transactions/{restaurant_id}", response_model=TransactionListResponse)
async def list_transactions_admin(
    restaurant_id: uuid.UUID,
    transaction_type: Optional[str] = None,
    customer_id: Optional[uuid.UUID] = None,
    start_date: Optional[date] = None,
    end_date: Optional[date] = None,
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """List all loyalty transactions for a restaurant (admin)."""
    restaurant = await get_restaurant_or_404(db, restaurant_id)
    await verify_restaurant_owner(restaurant, current_user)
    
    # Build query
    query = select(LoyaltyTransaction).where(
        LoyaltyTransaction.restaurant_id == restaurant_id
    )
    
    if transaction_type:
        query = query.where(LoyaltyTransaction.transaction_type == transaction_type)
    
    if customer_id:
        query = query.where(LoyaltyTransaction.customer_id == customer_id)
    
    if start_date:
        query = query.where(LoyaltyTransaction.created_at >= datetime.combine(start_date, datetime.min.time()))
    
    if end_date:
        query = query.where(LoyaltyTransaction.created_at <= datetime.combine(end_date, datetime.max.time()))
    
    # Count total
    count_result = await db.execute(
        select(func.count()).select_from(query.subquery())
    )
    total = count_result.scalar()
    
    # Pagination
    offset = (page - 1) * page_size
    query = query.order_by(LoyaltyTransaction.created_at.desc()).offset(offset).limit(page_size)
    
    result = await db.execute(query)
    transactions = result.scalars().all()
    
    total_pages = (total + page_size - 1) // page_size
    
    return TransactionListResponse(
        transactions=[
            LoyaltyTransactionResponse(
                id=t.id,
                customer_id=t.customer_id,
                transaction_type=t.transaction_type,
                points=t.points,
                balance_after=t.balance_after,
                description=t.description,
                created_at=t.created_at,
                order_id=t.order_id,
                reference_id=t.reference_id,
                reference_type=t.reference_type,
                extra_data=t.extra_data
            )
            for t in transactions
        ],
        total=total,
        page=page,
        page_size=page_size,
        total_pages=total_pages
    )