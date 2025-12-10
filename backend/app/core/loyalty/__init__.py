# backend/app/core/loyalty/__init__.py
"""
Loyalty Program Core Module

This module contains constants, enums, and validators used throughout
the loyalty program feature. Import from here for clean access:

Usage:
    from app.core.loyalty import TransactionType, TierLevel
    from app.core.loyalty import validate_points, validate_config
"""

# Constants and Enums (will be created in constants.py)
from app.core.loyalty.constants import (
    # Transaction Types
    TransactionType,
    
    # Tier Levels
    TierLevel,
    
    # Adjustment Reasons
    AdjustmentReason,
    
    # Reward Types
    RewardType,
    
    # Program Styles
    ProgramStyle,
    
    # Default Values
    DEFAULT_EARNING_RATE_RUPEES,
    DEFAULT_EARNING_RATE_POINTS,
    DEFAULT_REDEMPTION_POINTS,
    DEFAULT_REDEMPTION_RUPEES,
    DEFAULT_MIN_REDEMPTION_POINTS,
    DEFAULT_EXPIRY_MONTHS,
    
    # Tier Thresholds
    TIER_THRESHOLDS,
    TIER_MULTIPLIERS,
)

# Validators (will be created in validators.py)
from app.core.loyalty.validators import (
    validate_points,
    validate_positive_integer,
    validate_config_rates,
    validate_redemption_amount,
    validate_phone_number,
)

# Package metadata
__version__ = "1.0.0"
__author__ = "ShopInStreet"

# What gets exported with "from app.core.loyalty import *"
__all__ = [
    # Enums
    "TransactionType",
    "TierLevel",
    "AdjustmentReason",
    "RewardType",
    "ProgramStyle",
    
    # Default Values
    "DEFAULT_EARNING_RATE_RUPEES",
    "DEFAULT_EARNING_RATE_POINTS",
    "DEFAULT_REDEMPTION_POINTS",
    "DEFAULT_REDEMPTION_RUPEES",
    "DEFAULT_MIN_REDEMPTION_POINTS",
    "DEFAULT_EXPIRY_MONTHS",
    
    # Tier Configuration
    "TIER_THRESHOLDS",
    "TIER_MULTIPLIERS",
    
    # Validators
    "validate_points",
    "validate_positive_integer",
    "validate_config_rates",
    "validate_redemption_amount",
    "validate_phone_number",
]