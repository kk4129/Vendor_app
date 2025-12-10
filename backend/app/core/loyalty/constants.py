# backend/app/core/loyalty/constants.py
"""
Loyalty Program Constants

All enums, default values, and configuration constants for the loyalty system.
Import these instead of using magic strings/numbers in your code.

Usage:
    from app.core.loyalty.constants import TransactionType, TierLevel
    
    if transaction.type == TransactionType.EARN:
        ...
"""

from enum import Enum
from typing import Dict


# =============================================================================
# TRANSACTION TYPES
# =============================================================================

class TransactionType(str, Enum):
    """
    Types of loyalty point transactions.
    
    - EARN: Points awarded from completed order
    - REDEEM: Points used for discount/reward
    - EXPIRE: Points expired due to inactivity
    - ADJUST: Manual adjustment by staff
    - BONUS: Bonus points (welcome, birthday, etc.)
    - REFUND: Points refunded from cancelled redemption
    """
    EARN = "earn"
    REDEEM = "redeem"
    EXPIRE = "expire"
    ADJUST = "adjust"
    BONUS = "bonus"
    REFUND = "refund"


# =============================================================================
# TIER LEVELS
# =============================================================================

class TierLevel(str, Enum):
    """
    Customer tier levels based on lifetime spending.
    
    Higher tiers earn points at a multiplied rate.
    """
    BRONZE = "bronze"      # Default tier
    SILVER = "silver"      # 1.5x points
    GOLD = "gold"          # 2x points
    PLATINUM = "platinum"  # 3x points


# Tier thresholds (lifetime spend in rupees)
TIER_THRESHOLDS: Dict[TierLevel, int] = {
    TierLevel.BRONZE: 0,        # Default
    TierLevel.SILVER: 10000,    # ₹10,000 spent
    TierLevel.GOLD: 40000,      # ₹40,000 spent
    TierLevel.PLATINUM: 100000, # ₹1,00,000 spent
}

# Tier earning multipliers
TIER_MULTIPLIERS: Dict[TierLevel, float] = {
    TierLevel.BRONZE: 1.0,
    TierLevel.SILVER: 1.5,
    TierLevel.GOLD: 2.0,
    TierLevel.PLATINUM: 3.0,
}

# Tier display names (for UI)
TIER_DISPLAY_NAMES: Dict[TierLevel, str] = {
    TierLevel.BRONZE: "Bronze",
    TierLevel.SILVER: "Silver",
    TierLevel.GOLD: "Gold",
    TierLevel.PLATINUM: "Platinum",
}

# Tier colors (for UI badges)
TIER_COLORS: Dict[TierLevel, str] = {
    TierLevel.BRONZE: "#CD7F32",
    TierLevel.SILVER: "#C0C0C0",
    TierLevel.GOLD: "#FFD700",
    TierLevel.PLATINUM: "#E5E4E2",
}


# =============================================================================
# ADJUSTMENT REASONS
# =============================================================================

class AdjustmentReason(str, Enum):
    """
    Predefined reasons for manual point adjustments.
    
    Used for audit trail and reporting.
    """
    CUSTOMER_COMPLAINT = "customer_complaint"
    ORDER_ISSUE = "order_issue"
    SPECIAL_OCCASION = "special_occasion"
    REFERRAL_BONUS = "referral_bonus"
    MANUAL_CORRECTION = "manual_correction"
    PROMOTIONAL_BONUS = "promotional_bonus"
    GOODWILL_GESTURE = "goodwill_gesture"
    SYSTEM_ERROR_FIX = "system_error_fix"
    OTHER = "other"


# Display names for adjustment reasons
ADJUSTMENT_REASON_DISPLAY: Dict[AdjustmentReason, str] = {
    AdjustmentReason.CUSTOMER_COMPLAINT: "Customer Complaint Compensation",
    AdjustmentReason.ORDER_ISSUE: "Order Issue Apology",
    AdjustmentReason.SPECIAL_OCCASION: "Special Occasion Bonus",
    AdjustmentReason.REFERRAL_BONUS: "Referral Reward",
    AdjustmentReason.MANUAL_CORRECTION: "Manual Correction",
    AdjustmentReason.PROMOTIONAL_BONUS: "Promotional Bonus",
    AdjustmentReason.GOODWILL_GESTURE: "Goodwill Gesture",
    AdjustmentReason.SYSTEM_ERROR_FIX: "System Error Fix",
    AdjustmentReason.OTHER: "Other",
}


# =============================================================================
# REWARD TYPES
# =============================================================================

class RewardType(str, Enum):
    """
    Types of rewards that can be redeemed with points.
    """
    FREE_ITEM = "free_item"          # Specific menu item free
    DISCOUNT_FLAT = "discount_flat"  # Flat ₹ discount
    DISCOUNT_PERCENT = "discount_percent"  # Percentage discount
    FREE_DELIVERY = "free_delivery"  # Free delivery
    UPGRADE = "upgrade"              # Size/portion upgrade


# =============================================================================
# PROGRAM STYLES
# =============================================================================

class ProgramStyle(str, Enum):
    """
    Different loyalty program styles restaurants can choose.
    """
    POINTS_DISCOUNT = "points_discount"    # Points → ₹ off
    POINTS_REWARDS = "points_rewards"      # Points → specific items
    VISITS_BASED = "visits_based"          # Stamp card style
    CASHBACK = "cashback"                  # Direct cashback
    HYBRID = "hybrid"                      # Multiple styles combined


# =============================================================================
# DEFAULT VALUES
# =============================================================================

# Default earning rate: 10 points per ₹100 spent
DEFAULT_EARNING_RATE_RUPEES: int = 100
DEFAULT_EARNING_RATE_POINTS: int = 10

# Default redemption rate: 100 points = ₹50 off
DEFAULT_REDEMPTION_POINTS: int = 100
DEFAULT_REDEMPTION_RUPEES: int = 50

# Default minimum points to redeem
DEFAULT_MIN_REDEMPTION_POINTS: int = 100

# Default expiry period (months of inactivity)
DEFAULT_EXPIRY_MONTHS: int = 6

# Maximum points per single transaction (fraud prevention)
MAX_POINTS_PER_TRANSACTION: int = 10000

# Maximum discount percentage (cannot exceed order total)
MAX_DISCOUNT_PERCENTAGE: int = 100


# =============================================================================
# BONUS TYPES
# =============================================================================

class BonusType(str, Enum):
    """
    Types of bonus rules that can be configured.
    """
    WELCOME = "welcome"              # First order bonus
    BIRTHDAY = "birthday"            # Birthday bonus
    HAPPY_HOUR = "happy_hour"        # Time-based multiplier
    SPECIAL_DAY = "special_day"      # Day-based multiplier
    CATEGORY = "category"            # Category-based multiplier
    ORDER_VALUE = "order_value"      # Minimum order bonus
    STREAK = "streak"                # Consecutive orders bonus


# =============================================================================
# STATUS VALUES
# =============================================================================

class RewardStatus(str, Enum):
    """
    Status of a reward in the catalog.
    """
    ACTIVE = "active"
    INACTIVE = "inactive"
    EXPIRED = "expired"
    DELETED = "deleted"


class CustomerLoyaltyStatus(str, Enum):
    """
    Customer's loyalty account status.
    """
    ACTIVE = "active"        # Regular activity
    INACTIVE = "inactive"    # No orders in 30+ days
    AT_RISK = "at_risk"      # No orders in 60+ days, expiry warning
    EXPIRED = "expired"      # Points expired (180+ days)


# =============================================================================
# VALIDATION LIMITS
# =============================================================================

# Program name limits
MIN_PROGRAM_NAME_LENGTH: int = 3
MAX_PROGRAM_NAME_LENGTH: int = 50

# Points limits
MIN_POINTS_VALUE: int = 1
MAX_POINTS_VALUE: int = 1000000

# Rate limits
MIN_RATE_VALUE: int = 1
MAX_RATE_VALUE: int = 10000

# Pagination defaults
DEFAULT_PAGE_SIZE: int = 20
MAX_PAGE_SIZE: int = 100


# =============================================================================
# TIME CONSTANTS
# =============================================================================

# Days thresholds for customer status
DAYS_FOR_INACTIVE: int = 30
DAYS_FOR_AT_RISK: int = 60
DAYS_FOR_EXPIRED: int = 180

# Transaction history default limit
DEFAULT_TRANSACTION_LIMIT: int = 50
MAX_TRANSACTION_LIMIT: int = 200