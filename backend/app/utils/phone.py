"""
Phone number validation utilities.
Validates Indian phone numbers (+91).
"""

import re
from typing import Optional


def validate_indian_phone(phone: str) -> bool:
    """
    Validate Indian phone number format.
    
    Accepts:
        - +919876543210
        - 919876543210
        - 9876543210
    
    Args:
        phone: Phone number string
    
    Returns:
        True if valid, False otherwise
    """
    # Remove spaces and dashes
    phone = phone.replace(" ", "").replace("-", "")
    
    # Pattern: Optional +91 or 91, followed by 10 digits starting with 6-9
    pattern = r'^(\+91|91)?[6-9]\d{9}$'
    
    return bool(re.match(pattern, phone))


def normalize_phone(phone: str) -> str:
    """
    Normalize phone number to +91XXXXXXXXXX format.
    
    Args:
        phone: Phone number in any format
    
    Returns:
        Normalized phone number (+919876543210)
    """
    # Remove spaces and dashes
    phone = phone.replace(" ", "").replace("-", "")
    
    # Remove +91 or 91 prefix if exists
    if phone.startswith("+91"):
        phone = phone[3:]
    elif phone.startswith("91"):
        phone = phone[2:]
    
    # Add +91 prefix
    return f"+91{phone}"