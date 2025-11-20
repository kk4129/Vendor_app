"""
Authentication service.
Business logic for OTP-based authentication.
"""

from datetime import datetime
from typing import Optional, Tuple
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from app.models.user import User
from app.core.redis_client import set_otp, get_otp, delete_otp
from app.core.security import create_access_token
from app.utils.otp import generate_otp, get_otp_expiry


async def send_otp_service(phone: str, db: AsyncSession) -> Tuple[bool, str]:
    """
    Generate and send OTP to phone number.
    
    Args:
        phone: Normalized phone number
        db: Database session
    
    Returns:
        Tuple of (success, message)
    """
    # Generate 6-digit OTP
    otp = generate_otp()
    
    # Store in Redis/cache with 10 minute expiry
    set_otp(phone, otp, get_otp_expiry())
    
    # TODO: Send SMS via Twilio (for now, just print)
    print(f"📱 SMS to {phone}: Your OTP is {otp}")
    
    # In production, you'd do:
    # from twilio.rest import Client
    # client = Client(account_sid, auth_token)
    # client.messages.create(to=phone, from_=twilio_number, body=f"Your OTP is {otp}")
    
    return True, f"OTP sent to {phone}"


async def verify_otp_service(
    phone: str, 
    otp: str, 
    db: AsyncSession
) -> Tuple[bool, Optional[str], Optional[User]]:
    """
    Verify OTP and create/login user.
    
    Args:
        phone: Normalized phone number
        otp: OTP code entered by user
        db: Database session
    
    Returns:
        Tuple of (success, access_token, user)
    """
    # Get stored OTP from cache
    stored_otp = get_otp(phone)
    
    if not stored_otp:
        return False, None, None
    
    # Verify OTP matches
    if stored_otp != otp:
        return False, None, None
    
    # OTP is valid - delete it
    delete_otp(phone)
    
    # Find or create user
    result = await db.execute(select(User).where(User.phone == phone))
    user = result.scalars().first()
    
    if not user:
        # Create new user
        user = User(
            phone=phone,
            is_verified=True,
            last_login_at=datetime.utcnow()
        )
        db.add(user)
        await db.commit()
        await db.refresh(user)
    else:
        # Update existing user
        user.is_verified = True
        user.last_login_at = datetime.utcnow()
        await db.commit()
    
    # Create JWT token
    access_token = create_access_token(
        data={"sub": phone, "user_id": str(user.id)}
    )
    
    return True, access_token, user