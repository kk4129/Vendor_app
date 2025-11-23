"""
Loyalty Program Schemas (Pydantic)
Request/Response models for API validation
"""
from pydantic import BaseModel, Field, field_validator
from typing import Optional
from datetime import datetime
from decimal import Decimal
import uuid


# ============================================
# LOYALTY CONFIGURATION SCHEMAS
# ============================================

class LoyaltyConfigUpdate(BaseModel):
    """
    Schema for restaurant to configure loyalty program
    
    Used by: PUT /api/v1/restaurants/{id}/loyalty-config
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
    
    Used by: GET /api/v1/restaurants/{id}/loyalty-config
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


# ============================================
# LOYALTY BALANCE SCHEMAS
# ============================================

class LoyaltyBalanceResponse(BaseModel):
    """
    Customer's loyalty points balance
    
    Used by: GET /api/v1/loyalty/me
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


# ============================================
# TRANSACTION SCHEMAS
# ============================================

class LoyaltyTransactionResponse(BaseModel):
    """
    Single loyalty transaction
    
    Used by: GET /api/v1/loyalty/me/transactions
    """
    id: uuid.UUID
    transaction_type: str
    points: int
    balance_after: int
    description: Optional[str] = None
    created_at: datetime
    order_id: Optional[uuid.UUID] = None
    
    class Config:
        from_attributes = True


# ============================================
# REDEMPTION SCHEMAS
# ============================================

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


# ============================================
# EARNING SCHEMAS (Internal Use)
# ============================================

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


# ============================================
# HELPER SCHEMAS
# ============================================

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
