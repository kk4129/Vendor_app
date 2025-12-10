# backend/app/schemas/loyalty.py
"""
Loyalty Program Schemas (Pydantic)
Request/Response models for API validation

Sections:
1. Configuration Schemas
2. Balance Schemas
3. Transaction Schemas
4. Redemption Schemas
5. Earning Schemas
6. Reward Schemas (NEW)
7. Adjustment Schemas (NEW)
8. Customer Schemas (NEW)
9. Analytics Schemas (NEW)
10. Helper Schemas
"""
from pydantic import BaseModel, Field, field_validator, computed_field
from typing import Optional, List, Dict, Any
from datetime import datetime, date
from decimal import Decimal
from enum import Enum
import uuid


# =============================================================================
# ENUMS
# =============================================================================

class TransactionType(str, Enum):
    """Transaction type enum for filtering"""
    EARN = "earn"
    REDEEM = "redeem"
    EXPIRE = "expire"
    ADJUST = "adjust"
    BONUS = "bonus"
    REFUND = "refund"


class AdjustmentType(str, Enum):
    """Adjustment type enum"""
    ADD = "add"
    DEDUCT = "deduct"


class AdjustmentReason(str, Enum):
    """Predefined reasons for manual adjustments"""
    CUSTOMER_COMPLAINT = "customer_complaint"
    ORDER_ISSUE = "order_issue"
    SPECIAL_OCCASION = "special_occasion"
    REFERRAL_BONUS = "referral_bonus"
    MANUAL_CORRECTION = "manual_correction"
    PROMOTIONAL_BONUS = "promotional_bonus"
    GOODWILL_GESTURE = "goodwill_gesture"
    SYSTEM_ERROR_FIX = "system_error_fix"
    OTHER = "other"


class RewardType(str, Enum):
    """Types of rewards"""
    FREE_ITEM = "free_item"
    DISCOUNT_FLAT = "discount_flat"
    DISCOUNT_PERCENT = "discount_percent"
    FREE_DELIVERY = "free_delivery"
    UPGRADE = "upgrade"


class CustomerStatus(str, Enum):
    """Customer loyalty status"""
    ACTIVE = "active"
    INACTIVE = "inactive"
    AT_RISK = "at_risk"


# =============================================================================
# 1. LOYALTY CONFIGURATION SCHEMAS
# =============================================================================

class LoyaltyConfigUpdate(BaseModel):
    """
    Schema for restaurant to configure loyalty program
    
    Used by: PUT /api/v1/loyalty/config/{restaurant_id}
    """
    program_name: str = Field(
        ...,
        min_length=1,
        max_length=100,
        description="Name of loyalty program",
        examples=["Paradise Rewards"]
    )
    
    earning_rate_rupees: int = Field(
        ...,
        gt=0,
        description="Rupees spent to earn points",
        examples=[100]
    )
    
    earning_rate_points: int = Field(
        ...,
        gt=0,
        description="Points earned per rupees spent",
        examples=[10]
    )
    
    redemption_points: int = Field(
        ...,
        gt=0,
        description="Points needed for redemption",
        examples=[100]
    )
    
    redemption_rupees: int = Field(
        ...,
        gt=0,
        description="Rupees value of redeemed points",
        examples=[50]
    )
    
    min_redemption_points: int = Field(
        ...,
        gt=0,
        description="Minimum points required to redeem",
        examples=[100]
    )
    
    @field_validator('min_redemption_points')
    @classmethod
    def validate_min_redemption(cls, v, info):
        """Ensure min redemption is not more than redemption rate"""
        redemption_points = info.data.get('redemption_points')
        if redemption_points and v > redemption_points:
            raise ValueError(
                f"Minimum redemption ({v}) cannot be more than "
                f"redemption rate ({redemption_points})"
            )
        return v


class LoyaltyConfigResponse(BaseModel):
    """
    Response schema for loyalty configuration
    
    Used by: GET /api/v1/loyalty/config/{restaurant_id}
    """
    loyalty_enabled: bool
    program_name: Optional[str] = None
    earning_rate_rupees: Optional[int] = None
    earning_rate_points: Optional[int] = None
    redemption_points: Optional[int] = None
    redemption_rupees: Optional[int] = None
    min_redemption_points: Optional[int] = None
    
    class Config:
        from_attributes = True


# =============================================================================
# 2. LOYALTY BALANCE SCHEMAS
# =============================================================================

class LoyaltyBalanceResponse(BaseModel):
    """
    Customer's loyalty points balance
    
    Used by: GET /api/v1/loyalty/balance/{customer_id}
    """
    customer_id: uuid.UUID
    loyalty_points: int
    discount_value: Decimal = Field(
        description="Rupees value of current points"
    )
    last_order_date: Optional[datetime] = None
    days_since_last_order: int
    is_active: bool = Field(
        description="Are points still active? (not expired)"
    )
    
    class Config:
        from_attributes = True


# =============================================================================
# 3. TRANSACTION SCHEMAS
# =============================================================================

class LoyaltyTransactionResponse(BaseModel):
    """
    Single loyalty transaction
    
    Used by: GET /api/v1/loyalty/transactions
    """
    id: uuid.UUID
    customer_id: uuid.UUID
    transaction_type: str
    points: int
    balance_after: int
    description: Optional[str] = None
    created_at: datetime
    order_id: Optional[uuid.UUID] = None
    reference_id: Optional[uuid.UUID] = None
    reference_type: Optional[str] = None
    extra_data: Optional[Dict[str, Any]] = None
    
    class Config:
        from_attributes = True


class TransactionListRequest(BaseModel):
    """
    Query parameters for transaction list (admin)
    
    Used by: GET /api/v1/loyalty/transactions/{restaurant_id}
    """
    transaction_type: Optional[TransactionType] = None
    customer_id: Optional[uuid.UUID] = None
    start_date: Optional[date] = None
    end_date: Optional[date] = None
    page: int = Field(default=1, ge=1)
    page_size: int = Field(default=20, ge=1, le=100)


class TransactionListResponse(BaseModel):
    """
    Paginated transaction list response
    """
    transactions: List[LoyaltyTransactionResponse]
    total: int
    page: int
    page_size: int
    total_pages: int


# =============================================================================
# 4. REDEMPTION SCHEMAS
# =============================================================================

class LoyaltyRedeemRequest(BaseModel):
    """
    Request to redeem loyalty points
    
    Used by: POST /api/v1/loyalty/redeem
    """
    customer_id: uuid.UUID = Field(
        description="Customer redeeming points"
    )
    
    restaurant_id: uuid.UUID = Field(
        description="Restaurant where redeeming"
    )
    
    order_id: Optional[uuid.UUID] = Field(
        None,
        description="Order being applied to (optional)"
    )
    
    points_to_redeem: int = Field(
        ...,
        gt=0,
        description="Number of points to redeem"
    )
    
    order_total: Decimal = Field(
        ...,
        gt=0,
        description="Total order amount (to validate redemption limit)"
    )
    
    reward_id: Optional[uuid.UUID] = Field(
        None,
        description="Specific reward being redeemed (optional)"
    )


class LoyaltyRedeemResponse(BaseModel):
    """
    Response after redeeming points
    """
    success: bool
    points_redeemed: int
    discount_value: Decimal
    new_balance: int
    transaction_id: uuid.UUID
    message: str
    reward_name: Optional[str] = None


# =============================================================================
# 5. EARNING SCHEMAS (Internal Use)
# =============================================================================

class LoyaltyEarnRequest(BaseModel):
    """
    Request to award loyalty points (system-triggered)
    
    Used by: POST /api/v1/loyalty/earn
    """
    customer_id: uuid.UUID
    restaurant_id: uuid.UUID
    order_id: uuid.UUID
    order_amount: Decimal = Field(
        ...,
        gt=0,
        description="Order total amount"
    )


class LoyaltyEarnResponse(BaseModel):
    """
    Response after earning points
    """
    success: bool
    points_earned: int
    new_balance: int
    transaction_id: uuid.UUID
    message: str


# =============================================================================
# 6. REWARD SCHEMAS (NEW)
# =============================================================================

class RewardValueSchema(BaseModel):
    """
    Reward value configuration based on type
    
    For free_item: {"menu_item_id": "uuid", "menu_item_name": "Coke"}
    For discount_flat: {"amount": 50}
    For discount_percent: {"percent": 10, "max_discount": 100}
    """
    menu_item_id: Optional[uuid.UUID] = None
    menu_item_name: Optional[str] = None
    amount: Optional[int] = None
    percent: Optional[int] = Field(None, ge=1, le=100)
    max_discount: Optional[int] = None


class RewardCreateRequest(BaseModel):
    """
    Create a new reward
    
    Used by: POST /api/v1/loyalty/rewards/{restaurant_id}
    """
    name: str = Field(
        ...,
        min_length=1,
        max_length=100,
        description="Reward name",
        examples=["Free Soft Drink"]
    )
    
    description: Optional[str] = Field(
        None,
        max_length=500,
        description="Reward description"
    )
    
    points_required: int = Field(
        ...,
        gt=0,
        le=10000,
        description="Points needed to redeem",
        examples=[100]
    )
    
    reward_type: RewardType = Field(
        ...,
        description="Type of reward"
    )
    
    reward_value: RewardValueSchema = Field(
        ...,
        description="Type-specific reward configuration"
    )
    
    menu_item_id: Optional[uuid.UUID] = Field(
        None,
        description="Link to specific menu item (for free_item type)"
    )
    
    image_url: Optional[str] = None
    
    is_active: bool = Field(default=True)
    
    usage_limit: Optional[int] = Field(
        None,
        gt=0,
        description="Maximum total redemptions (null = unlimited)"
    )
    
    per_customer_limit: Optional[int] = Field(
        None,
        gt=0,
        description="Max per customer (null = unlimited)"
    )
    
    valid_from: Optional[datetime] = None
    valid_until: Optional[datetime] = None
    
    terms_conditions: Optional[str] = Field(
        None,
        max_length=1000
    )
    
    display_order: int = Field(default=0)


class RewardUpdateRequest(BaseModel):
    """
    Update an existing reward
    
    Used by: PUT /api/v1/loyalty/rewards/{restaurant_id}/{reward_id}
    """
    name: Optional[str] = Field(None, min_length=1, max_length=100)
    description: Optional[str] = Field(None, max_length=500)
    points_required: Optional[int] = Field(None, gt=0, le=10000)
    reward_type: Optional[RewardType] = None
    reward_value: Optional[RewardValueSchema] = None
    menu_item_id: Optional[uuid.UUID] = None
    image_url: Optional[str] = None
    is_active: Optional[bool] = None
    usage_limit: Optional[int] = Field(None, gt=0)
    per_customer_limit: Optional[int] = Field(None, gt=0)
    valid_from: Optional[datetime] = None
    valid_until: Optional[datetime] = None
    terms_conditions: Optional[str] = Field(None, max_length=1000)
    display_order: Optional[int] = None


class RewardResponse(BaseModel):
    """
    Reward response
    
    Used by: GET /api/v1/loyalty/rewards/{restaurant_id}
    """
    id: uuid.UUID
    restaurant_id: uuid.UUID
    name: str
    description: Optional[str] = None
    points_required: int
    reward_type: str
    reward_value: Dict[str, Any]
    menu_item_id: Optional[uuid.UUID] = None
    image_url: Optional[str] = None
    is_active: bool
    is_available: bool  # Computed property from model
    usage_limit: Optional[int] = None
    usage_count: int
    remaining_redemptions: Optional[int] = None
    per_customer_limit: Optional[int] = None
    valid_from: Optional[datetime] = None
    valid_until: Optional[datetime] = None
    is_expired: bool
    is_sold_out: bool
    display_order: int
    terms_conditions: Optional[str] = None
    created_at: datetime
    updated_at: datetime
    
    class Config:
        from_attributes = True


class RewardListResponse(BaseModel):
    """
    List of rewards response
    """
    rewards: List[RewardResponse]
    total: int
    active_count: int
    inactive_count: int


# =============================================================================
# 7. ADJUSTMENT SCHEMAS (NEW)
# =============================================================================

class AdjustmentCreateRequest(BaseModel):
    """
    Create a manual point adjustment
    
    Used by: POST /api/v1/loyalty/adjustments/{restaurant_id}
    """
    customer_id: uuid.UUID = Field(
        ...,
        description="Customer to adjust points for"
    )
    
    adjustment_type: AdjustmentType = Field(
        ...,
        description="Add or deduct points"
    )
    
    points: int = Field(
        ...,
        gt=0,
        le=10000,
        description="Points to add/deduct (always positive)"
    )
    
    reason: AdjustmentReason = Field(
        ...,
        description="Reason for adjustment"
    )
    
    notes: Optional[str] = Field(
        None,
        max_length=500,
        description="Additional notes"
    )


class AdjustmentResponse(BaseModel):
    """
    Adjustment response
    
    Used by: GET /api/v1/loyalty/adjustments/{restaurant_id}
    """
    id: uuid.UUID
    customer_id: uuid.UUID
    restaurant_id: uuid.UUID
    adjusted_by: Optional[uuid.UUID] = None
    adjusted_by_name: Optional[str] = None  # Populated from join
    adjustment_type: str
    points: int
    signed_points: int  # +ve for add, -ve for deduct
    balance_before: int
    balance_after: int
    reason: str
    reason_display: Optional[str] = None  # Human-readable reason
    notes: Optional[str] = None
    created_at: datetime
    
    # Customer info (populated from join)
    customer_name: Optional[str] = None
    customer_phone: Optional[str] = None
    
    class Config:
        from_attributes = True


class AdjustmentListRequest(BaseModel):
    """
    Query parameters for adjustment list
    """
    customer_id: Optional[uuid.UUID] = None
    adjustment_type: Optional[AdjustmentType] = None
    reason: Optional[AdjustmentReason] = None
    start_date: Optional[date] = None
    end_date: Optional[date] = None
    page: int = Field(default=1, ge=1)
    page_size: int = Field(default=20, ge=1, le=100)


class AdjustmentListResponse(BaseModel):
    """
    Paginated adjustment list
    """
    adjustments: List[AdjustmentResponse]
    total: int
    page: int
    page_size: int
    total_pages: int
    total_added: int  # Sum of all additions
    total_deducted: int  # Sum of all deductions


# =============================================================================
# 8. CUSTOMER SCHEMAS (NEW) - Admin View
# =============================================================================

class LoyaltyCustomerSummary(BaseModel):
    """
    Customer summary for loyalty admin list
    
    Used by: GET /api/v1/loyalty/customers/{restaurant_id}
    """
    customer_id: uuid.UUID
    name: str
    phone: str
    email: Optional[str] = None
    
    # Loyalty data
    loyalty_points: int
    points_value: Decimal  # Rupee value of points
    total_earned: int  # Lifetime points earned
    total_redeemed: int  # Lifetime points redeemed
    
    # Order data
    total_orders: int
    total_spent: Decimal
    average_order_value: Decimal
    
    # Activity
    first_order_date: Optional[datetime] = None
    last_order_date: Optional[datetime] = None
    days_since_last_order: int
    status: CustomerStatus
    
    # Tier (if enabled)
    tier: Optional[str] = None
    
    class Config:
        from_attributes = True


class LoyaltyCustomerDetail(LoyaltyCustomerSummary):
    """
    Detailed customer view for admin
    
    Used by: GET /api/v1/loyalty/customers/{restaurant_id}/{customer_id}
    """
    # Recent transactions
    recent_transactions: List[LoyaltyTransactionResponse] = []
    
    # Recent adjustments
    recent_adjustments: List[AdjustmentResponse] = []
    
    # Reward redemptions
    rewards_redeemed: int = 0
    favorite_reward: Optional[str] = None


class CustomerListRequest(BaseModel):
    """
    Query parameters for customer list
    """
    search: Optional[str] = Field(
        None,
        description="Search by name or phone"
    )
    status: Optional[CustomerStatus] = None
    min_points: Optional[int] = Field(None, ge=0)
    max_points: Optional[int] = None
    sort_by: str = Field(
        default="loyalty_points",
        pattern="^(loyalty_points|total_spent|last_order_date|name)$"
    )
    sort_order: str = Field(
        default="desc",
        pattern="^(asc|desc)$"
    )
    page: int = Field(default=1, ge=1)
    page_size: int = Field(default=20, ge=1, le=100)


class CustomerListResponse(BaseModel):
    """
    Paginated customer list
    """
    customers: List[LoyaltyCustomerSummary]
    total: int
    page: int
    page_size: int
    total_pages: int
    
    # Summary stats
    total_points_outstanding: int
    total_points_value: Decimal
    active_customers: int
    at_risk_customers: int


# =============================================================================
# 9. ANALYTICS SCHEMAS (NEW)
# =============================================================================

class LoyaltyDashboardKPIs(BaseModel):
    """
    Dashboard KPI metrics
    
    Used by: GET /api/v1/loyalty/analytics/{restaurant_id}/dashboard
    """
    # Member stats
    total_members: int
    new_members_this_week: int
    new_members_change_percent: float  # vs previous week
    
    # Points stats
    total_points_outstanding: int
    points_outstanding_value: Decimal
    
    # Redemption stats
    total_redeemed_this_month: int
    redemption_value_this_month: Decimal
    redemption_count_this_month: int
    
    # Activity stats
    points_earned_today: int
    points_redeemed_today: int
    transactions_today: int
    
    # Engagement
    active_rate: float  # % of members active in last 30 days
    redemption_rate: float  # % of earned points that get redeemed
    
    class Config:
        from_attributes = True


class PointsTrendData(BaseModel):
    """
    Points trend for charts
    """
    date: date
    points_earned: int
    points_redeemed: int
    net_points: int


class LoyaltyTrendsResponse(BaseModel):
    """
    Trends data for charts
    
    Used by: GET /api/v1/loyalty/analytics/{restaurant_id}/trends
    """
    period: str  # "week", "month", "quarter"
    data: List[PointsTrendData]
    
    # Summary
    total_earned: int
    total_redeemed: int
    net_change: int


class TopCustomerResponse(BaseModel):
    """
    Top customer for leaderboard
    """
    rank: int
    customer_id: uuid.UUID
    name: str
    phone: str
    loyalty_points: int
    total_spent: Decimal
    total_orders: int


class LoyaltyAnalyticsSummary(BaseModel):
    """
    Complete analytics summary
    
    Used by: GET /api/v1/loyalty/analytics/{restaurant_id}
    """
    kpis: LoyaltyDashboardKPIs
    trends: LoyaltyTrendsResponse
    top_customers: List[TopCustomerResponse]
    
    # Reward performance
    top_rewards: List[Dict[str, Any]]  # [{name, redemptions, points_used}]
    
    # Adjustment summary
    adjustments_this_month: int
    adjustment_points_added: int
    adjustment_points_deducted: int


# =============================================================================
# 10. HELPER SCHEMAS
# =============================================================================

class PointsCalculationResponse(BaseModel):
    """
    Helper schema to show points calculation
    Used for previewing points before order completion
    """
    order_amount: Decimal
    points_earned: int
    calculation: str = Field(
        description="Human-readable calculation",
        examples=["₹450 ÷ ₹100 × 10 points = 45 points"]
    )


class LoyaltyMessageResponse(BaseModel):
    """
    Generic message response
    """
    success: bool
    message: str
    data: Optional[Dict[str, Any]] = None


class BulkAdjustmentRequest(BaseModel):
    """
    Bulk adjustment for multiple customers
    
    Used by: POST /api/v1/loyalty/adjustments/{restaurant_id}/bulk
    """
    customer_ids: List[uuid.UUID] = Field(
        ...,
        min_length=1,
        max_length=100,
        description="List of customer IDs"
    )
    
    adjustment_type: AdjustmentType
    points: int = Field(..., gt=0, le=1000)
    reason: AdjustmentReason
    notes: Optional[str] = None


class BulkAdjustmentResponse(BaseModel):
    """
    Bulk adjustment response
    """
    success: bool
    total_customers: int
    successful: int
    failed: int
    total_points_adjusted: int
    errors: List[Dict[str, str]] = []  # [{customer_id, error}]