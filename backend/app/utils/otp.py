"""
OTP (One-Time Password) utilities.
Generate and validate OTP codes.
"""

import random
import string
from datetime import datetime, timedelta
from typing import Optional


def generate_otp(length: int = 6) -> str:
    """
    Generate a random numeric OTP.
    
    Args:
        length: Length of OTP (default 6 digits)
    
    Returns:
        String of random digits (e.g., "123456")
    """
    return ''.join(random.choices(string.digits, k=length))


def create_otp_key(phone: str) -> str:
    """
    Create Redis key for storing OTP.
    
    Args:
        phone: Phone number
    
    Returns:
        Redis key string (e.g., "otp:+919876543210")
    """
    return f"otp:{phone}"


def get_otp_expiry() -> int:
    """
    Get OTP expiry time in seconds.
    
    Returns:
        Expiry time in seconds (default 10 minutes = 600 seconds)
    """
    return 10 * 60  # 10 minutes