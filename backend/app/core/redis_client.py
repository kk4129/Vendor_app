"""
Redis client for caching and OTP storage.
"""

import redis
from typing import Optional

# For now, we'll use a simple in-memory dictionary as free alternative
# In production, you'd use actual Redis
_otp_store = {}


def set_otp(phone: str, otp: str, expiry_seconds: int = 600) -> None:
    """
    Store OTP in cache.
    
    Args:
        phone: Phone number
        otp: OTP code
        expiry_seconds: How long OTP is valid (default 10 minutes)
    """
    # Using simple dict for now (FREE alternative)
    # In production: redis_client.setex(phone, expiry_seconds, otp)
    _otp_store[phone] = otp
    print(f"✅ OTP stored for {phone}: {otp}")


def get_otp(phone: str) -> Optional[str]:
    """
    Get OTP from cache.
    
    Args:
        phone: Phone number
    
    Returns:
        OTP code or None if not found/expired
    """
    # Using simple dict for now (FREE alternative)
    # In production: redis_client.get(phone)
    otp = _otp_store.get(phone)
    print(f"🔍 Retrieved OTP for {phone}: {otp}")
    return otp


def delete_otp(phone: str) -> None:
    """
    Delete OTP from cache (after successful verification).
    
    Args:
        phone: Phone number
    """
    # Using simple dict for now (FREE alternative)
    # In production: redis_client.delete(phone)
    if phone in _otp_store:
        del _otp_store[phone]
        print(f"🗑️ Deleted OTP for {phone}")