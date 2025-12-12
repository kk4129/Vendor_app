"""
Authentication endpoints.
Handles OTP-based login.

UPDATED: Now includes restaurant_id in verify-otp response
"""

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from app.db.session import get_db
from app.schemas.auth import (
    SendOTPRequest,
    SendOTPResponse,
    VerifyOTPRequest,
    TokenResponse,
)
from app.services.auth_service import send_otp_service, verify_otp_service
from app.models.restaurant import Restaurant  # ADD THIS IMPORT


router = APIRouter()


@router.post("/send-otp", response_model=SendOTPResponse)
async def send_otp(
    request: SendOTPRequest,
    db: AsyncSession = Depends(get_db)
):
    """
    Send OTP to phone number.
    
    - **phone**: Indian phone number (will be normalized)
    - Returns: Success message
    """
    success, message = await send_otp_service(request.phone, db)
    
    if not success:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to send OTP"
        )
    
    return SendOTPResponse(
        message=message,
        phone=request.phone
    )


@router.post("/verify-otp", response_model=TokenResponse)
async def verify_otp(
    request: VerifyOTPRequest,
    db: AsyncSession = Depends(get_db)
):
    """
    Verify OTP and login.
    
    - **phone**: Indian phone number
    - **otp**: 6-digit OTP code
    - Returns: JWT access token and user data (including restaurant_id if available)
    """
    success, access_token, user = await verify_otp_service(
        request.phone,
        request.otp,
        db
    )
    
    if not success or not access_token or not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired OTP"
        )
    
    # ==========================================================================
    # NEW: Fetch user's restaurant to include restaurant_id in response
    # ==========================================================================
    restaurant_id = None
    restaurant_name = None
    
    try:
        # Query for restaurant owned by this user
        # Use scalars().first() to get the first restaurant (user may own multiple)
        result = await db.execute(
            select(Restaurant).where(Restaurant.owner_id == user.id)
        )
        restaurant = result.scalars().first()  # ← CHANGED from scalar_one_or_none()
        
        print(f"DEBUG: user.id = {user.id}")
        print(f"DEBUG: restaurant found = {restaurant}")
        
        if restaurant:
            restaurant_id = str(restaurant.id)
            restaurant_name = restaurant.name
            print(f"DEBUG: restaurant_id = {restaurant_id}, name = {restaurant_name}")
    except Exception as e:
        # Log error but don't fail login if restaurant fetch fails
        print(f"Warning: Could not fetch restaurant for user {user.id}: {e}")
    
    # ==========================================================================
    # Return response with restaurant_id included
    # ==========================================================================
    return TokenResponse(
        access_token=access_token,
        token_type="bearer",
        user={
            "id": str(user.id),
            "phone": user.phone,
            "name": user.name,
            "is_verified": user.is_verified,
            "restaurant_id": restaurant_id,      # NEW
            "restaurant_name": restaurant_name,  # NEW
        }
    )


@router.post("/logout")
async def logout():
    """
    Logout (client should delete token).
    
    Note: JWT tokens are stateless, so logout is handled client-side
    by deleting the token. Server doesn't need to do anything.
    """
    return {"message": "Logged out successfully"}