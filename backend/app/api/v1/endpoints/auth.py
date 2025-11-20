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


@router.post("/verify-otp", response_model=TokenResponse)
async def verify_otp(
    request: VerifyOTPRequest,
    db: AsyncSession = Depends(get_db)
):
    """
    Verify OTP and login.
    
    - **phone**: Indian phone number
    - **otp**: 6-digit OTP code
    - Returns: JWT access token and user data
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
    
    return TokenResponse(
        access_token=access_token,
        token_type="bearer",
        user={
            "id": str(user.id),
            "phone": user.phone,
            "name": user.name,
            "is_verified": user.is_verified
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