"""
Authentication endpoints.
Handles OTP-based login.
"""

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.session import get_db
from app.schemas.auth import (
    SendOTPRequest,
    SendOTPResponse,
    VerifyOTPRequest,
    TokenResponse,
)
from app.services.auth_service import send_otp_service, verify_otp_service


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


from sqlalchemy import select
from app.models.restaurant import Restaurant

@router.post("/verify-otp", response_model=TokenResponse)
async def verify_otp(
    request: VerifyOTPRequest,
    db: AsyncSession = Depends(get_db)
):
    """
    Verify OTP and login.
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
    
    # Fetch user's restaurant
    restaurant_id = None
    restaurant_name = None
    
    result = await db.execute(
        select(Restaurant).where(Restaurant.owner_id == user.id).limit(1)
    )
    restaurant = result.scalar_one_or_none()
    
    if restaurant:
        restaurant_id = str(restaurant.id)
        restaurant_name = restaurant.name
    
    return TokenResponse(
        access_token=access_token,
        token_type="bearer",
        user={
            "id": str(user.id),
            "phone": user.phone,
            "name": user.name,
            "is_verified": user.is_verified,
            "restaurant_id": restaurant_id,      # ✅ Added
            "restaurant_name": restaurant_name,  # ✅ Added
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