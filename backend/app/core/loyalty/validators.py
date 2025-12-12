# backend/app/core/loyalty/validators.py
"""
Loyalty Program Validators

Reusable validation functions for loyalty program data.
Used by Pydantic schemas and API endpoints.

Usage:
    from app.core.loyalty.validators import validate_points, validate_config_rates
    
    # In Pydantic schema:
    points: int = Field(..., validators=[validate_points])
    
    # Direct usage:
    is_valid, error = validate_points(100)
"""

import re
from typing import Tuple, Optional, Any
from decimal import Decimal

from app.core.loyalty.constants import (
    MIN_POINTS_VALUE,
    MAX_POINTS_VALUE,
    MIN_RATE_VALUE,
    MAX_RATE_VALUE,
    MIN_PROGRAM_NAME_LENGTH,
    MAX_PROGRAM_NAME_LENGTH,
    DEFAULT_MIN_REDEMPTION_POINTS,
)


# =============================================================================
# POINTS VALIDATORS
# =============================================================================

def validate_points(value: int) -> Tuple[bool, Optional[str]]:
    """
    Validate a points value.
    
    Args:
        value: Points value to validate
        
    Returns:
        Tuple of (is_valid, error_message)
        
    Example:
        >>> validate_points(100)
        (True, None)
        >>> validate_points(-50)
        (False, "Points must be positive")
    """
    if not isinstance(value, int):
        return False, "Points must be an integer"
    
    if value < MIN_POINTS_VALUE:
        return False, f"Points must be at least {MIN_POINTS_VALUE}"
    
    if value > MAX_POINTS_VALUE:
        return False, f"Points cannot exceed {MAX_POINTS_VALUE}"
    
    return True, None


def validate_positive_integer(
    value: Any, 
    field_name: str = "Value",
    min_value: int = 1,
    max_value: Optional[int] = None
) -> Tuple[bool, Optional[str]]:
    """
    Validate that a value is a positive integer within bounds.
    
    Args:
        value: Value to validate
        field_name: Name for error messages
        min_value: Minimum allowed value
        max_value: Maximum allowed value (optional)
        
    Returns:
        Tuple of (is_valid, error_message)
    """
    if value is None:
        return False, f"{field_name} is required"
    
    if not isinstance(value, int):
        return False, f"{field_name} must be an integer"
    
    if value < min_value:
        return False, f"{field_name} must be at least {min_value}"
    
    if max_value is not None and value > max_value:
        return False, f"{field_name} cannot exceed {max_value}"
    
    return True, None


# =============================================================================
# CONFIGURATION VALIDATORS
# =============================================================================

def validate_config_rates(
    earning_rate_rupees: int,
    earning_rate_points: int,
    redemption_points: int,
    redemption_rupees: int,
    min_redemption_points: int
) -> Tuple[bool, Optional[str]]:
    """
    Validate loyalty program configuration rates.
    
    Business Rules:
    - All rates must be positive integers
    - min_redemption_points cannot exceed redemption_points
    - Rates must be within allowed limits
    
    Args:
        earning_rate_rupees: Rupees spent to earn points
        earning_rate_points: Points earned per earning_rate_rupees
        redemption_points: Points needed to redeem
        redemption_rupees: Discount value when redeeming
        min_redemption_points: Minimum points to start redeeming
        
    Returns:
        Tuple of (is_valid, error_message)
    """
    # Validate earning rate rupees
    is_valid, error = validate_positive_integer(
        earning_rate_rupees, 
        "Earning rate (rupees)",
        MIN_RATE_VALUE,
        MAX_RATE_VALUE
    )
    if not is_valid:
        return False, error
    
    # Validate earning rate points
    is_valid, error = validate_positive_integer(
        earning_rate_points, 
        "Earning rate (points)",
        MIN_RATE_VALUE,
        MAX_RATE_VALUE
    )
    if not is_valid:
        return False, error
    
    # Validate redemption points
    is_valid, error = validate_positive_integer(
        redemption_points, 
        "Redemption points",
        MIN_RATE_VALUE,
        MAX_RATE_VALUE
    )
    if not is_valid:
        return False, error
    
    # Validate redemption rupees
    is_valid, error = validate_positive_integer(
        redemption_rupees, 
        "Redemption rupees",
        MIN_RATE_VALUE,
        MAX_RATE_VALUE
    )
    if not is_valid:
        return False, error
    
    # Validate min redemption points
    is_valid, error = validate_positive_integer(
        min_redemption_points, 
        "Minimum redemption points",
        MIN_RATE_VALUE,
        MAX_RATE_VALUE
    )
    if not is_valid:
        return False, error
    
    # Business rule: min_redemption cannot exceed redemption_points
    if min_redemption_points > redemption_points:
        return False, (
            f"Minimum redemption points ({min_redemption_points}) "
            f"cannot exceed redemption points ({redemption_points})"
        )
    
    return True, None


def validate_program_name(name: str) -> Tuple[bool, Optional[str]]:
    """
    Validate loyalty program name.
    
    Rules:
    - Length between MIN and MAX
    - No special characters except spaces
    - Not empty or whitespace only
    
    Args:
        name: Program name to validate
        
    Returns:
        Tuple of (is_valid, error_message)
    """
    if not name or not name.strip():
        return False, "Program name cannot be empty"
    
    name = name.strip()
    
    if len(name) < MIN_PROGRAM_NAME_LENGTH:
        return False, f"Program name must be at least {MIN_PROGRAM_NAME_LENGTH} characters"
    
    if len(name) > MAX_PROGRAM_NAME_LENGTH:
        return False, f"Program name cannot exceed {MAX_PROGRAM_NAME_LENGTH} characters"
    
    # Allow letters, numbers, spaces, and basic punctuation
    if not re.match(r'^[a-zA-Z0-9\s\-\'&]+$', name):
        return False, "Program name can only contain letters, numbers, spaces, hyphens, apostrophes, and ampersands"
    
    return True, None


# =============================================================================
# REDEMPTION VALIDATORS
# =============================================================================

def validate_redemption_amount(
    points_to_redeem: int,
    customer_balance: int,
    min_redemption_points: int,
    order_total: Optional[Decimal] = None,
    redemption_points: int = 100,
    redemption_rupees: int = 50
) -> Tuple[bool, Optional[str]]:
    """
    Validate a points redemption request.
    
    Business Rules:
    - Customer must have enough points
    - Must meet minimum redemption threshold
    - Discount cannot exceed order total (if provided)
    
    Args:
        points_to_redeem: Points customer wants to redeem
        customer_balance: Customer's current points balance
        min_redemption_points: Minimum points required to redeem
        order_total: Current order total (optional)
        redemption_points: Points needed for redemption_rupees discount
        redemption_rupees: Discount value per redemption_points
        
    Returns:
        Tuple of (is_valid, error_message)
    """
    # Validate points value
    is_valid, error = validate_points(points_to_redeem)
    if not is_valid:
        return False, error
    
    # Check minimum redemption
    if points_to_redeem < min_redemption_points:
        return False, f"Minimum redemption is {min_redemption_points} points"
    
    # Check balance
    if points_to_redeem > customer_balance:
        return False, (
            f"Insufficient points. Customer has {customer_balance} points, "
            f"trying to redeem {points_to_redeem}"
        )
    
    # Check order total if provided
    if order_total is not None:
        # Calculate discount value
        discount = (points_to_redeem / redemption_points) * redemption_rupees
        
        if Decimal(str(discount)) > order_total:
            # Calculate max redeemable points
            max_points = int((float(order_total) / redemption_rupees) * redemption_points)
            return False, (
                f"Discount (₹{discount:.2f}) exceeds order total (₹{order_total}). "
                f"Maximum {max_points} points can be redeemed for this order."
            )
    
    return True, None


def validate_adjustment_points(
    points: int,
    is_deduction: bool,
    customer_balance: int
) -> Tuple[bool, Optional[str]]:
    """
    Validate a manual point adjustment.
    
    Rules:
    - Points must be positive
    - Deduction cannot exceed current balance
    
    Args:
        points: Absolute points value (always positive)
        is_deduction: True if deducting points
        customer_balance: Customer's current balance
        
    Returns:
        Tuple of (is_valid, error_message)
    """
    is_valid, error = validate_positive_integer(points, "Adjustment points")
    if not is_valid:
        return False, error
    
    if is_deduction and points > customer_balance:
        return False, (
            f"Cannot deduct {points} points. "
            f"Customer only has {customer_balance} points."
        )
    
    return True, None


# =============================================================================
# PHONE NUMBER VALIDATOR
# =============================================================================

def validate_phone_number(phone: str) -> Tuple[bool, Optional[str]]:
    """
    Validate Indian phone number format.
    
    Accepts:
    - 10 digit number: 9876543210
    - With country code: +919876543210 or 919876543210
    
    Args:
        phone: Phone number to validate
        
    Returns:
        Tuple of (is_valid, error_message)
    """
    if not phone:
        return False, "Phone number is required"
    
    # Remove spaces and dashes
    phone = phone.replace(" ", "").replace("-", "")
    
    # Pattern: optional +91 or 91, then 10 digits starting with 6-9
    pattern = r'^(\+91|91)?[6-9]\d{9}$'
    
    if not re.match(pattern, phone):
        return False, "Invalid phone number. Must be a valid 10-digit Indian mobile number"
    
    return True, None


def normalize_phone_number(phone: str) -> str:
    """
    Normalize phone number to 10-digit format.
    
    Args:
        phone: Phone number in any format
        
    Returns:
        10-digit phone number
        
    Example:
        >>> normalize_phone_number("+919876543210")
        "9876543210"
    """
    phone = phone.replace(" ", "").replace("-", "")
    
    # Remove +91 or 91 prefix
    if phone.startswith("+91"):
        phone = phone[3:]
    elif phone.startswith("91") and len(phone) == 12:
        phone = phone[2:]
    
    return phone


# =============================================================================
# REWARD VALIDATORS
# =============================================================================

def validate_reward_points(
    points_required: int,
    min_points: int = 10,
    max_points: int = 10000
) -> Tuple[bool, Optional[str]]:
    """
    Validate points required for a reward.
    
    Args:
        points_required: Points needed to redeem reward
        min_points: Minimum allowed
        max_points: Maximum allowed
        
    Returns:
        Tuple of (is_valid, error_message)
    """
    return validate_positive_integer(
        points_required,
        "Points required",
        min_points,
        max_points
    )


def validate_discount_value(
    value: float,
    discount_type: str,  # "flat" or "percent"
    max_flat: float = 10000,
    max_percent: float = 100
) -> Tuple[bool, Optional[str]]:
    """
    Validate discount value based on type.
    
    Args:
        value: Discount value
        discount_type: "flat" for rupees, "percent" for percentage
        max_flat: Maximum flat discount
        max_percent: Maximum percentage (typically 100)
        
    Returns:
        Tuple of (is_valid, error_message)
    """
    if value <= 0:
        return False, "Discount value must be positive"
    
    if discount_type == "flat":
        if value > max_flat:
            return False, f"Flat discount cannot exceed ₹{max_flat}"
    elif discount_type == "percent":
        if value > max_percent:
            return False, f"Percentage discount cannot exceed {max_percent}%"
    else:
        return False, f"Invalid discount type: {discount_type}"
    
    return True, None