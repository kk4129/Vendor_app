"""
Authentication Schemas
Pydantic models for auth request/response validation

UPDATED: Added restaurant_id and restaurant_name to UserResponse
"""

from pydantic import BaseModel, Field, field_validator
from typing import Optional
import re


class SendOTPRequest(BaseModel):
    """Request body for sending OTP."""
    phone: str = Field(
        ...,
        description="Indian phone number (10 digits, with or without +91)",
        examples=["9876543210", "+919876543210"]
    )
    
    @field_validator('phone')
    @classmethod
    def validate_phone(cls, v: str) -> str:
        """Normalize and validate Indian phone number."""
        # Remove all non-digits except leading +
        cleaned = re.sub(r'[^\d+]', '', v)
        
        # Handle different formats
        if cleaned.startswith('+91'):
            cleaned = cleaned[3:]
        elif cleaned.startswith('91') and len(cleaned) == 12:
            cleaned = cleaned[2:]
        elif cleaned.startswith('0'):
            cleaned = cleaned[1:]
        
        # Validate 10 digits
        if not re.match(r'^\d{10}$', cleaned):
            raise ValueError('Phone must be 10 digits')
        
        # Return normalized format
        return f"+91{cleaned}"


class SendOTPResponse(BaseModel):
    """Response after sending OTP."""
    message: str = Field(..., description="Success message")
    phone: str = Field(..., description="Normalized phone number")


class VerifyOTPRequest(BaseModel):
    """Request body for verifying OTP."""
    phone: str = Field(
        ...,
        description="Phone number that received OTP",
        examples=["9876543210"]
    )
    otp: str = Field(
        ...,
        min_length=6,
        max_length=6,
        description="6-digit OTP code",
        examples=["123456"]
    )
    
    @field_validator('phone')
    @classmethod
    def validate_phone(cls, v: str) -> str:
        """Normalize phone number."""
        cleaned = re.sub(r'[^\d+]', '', v)
        if cleaned.startswith('+91'):
            cleaned = cleaned[3:]
        elif cleaned.startswith('91') and len(cleaned) == 12:
            cleaned = cleaned[2:]
        elif cleaned.startswith('0'):
            cleaned = cleaned[1:]
        if not re.match(r'^\d{10}$', cleaned):
            raise ValueError('Phone must be 10 digits')
        return f"+91{cleaned}"
    
    @field_validator('otp')
    @classmethod
    def validate_otp(cls, v: str) -> str:
        """Validate OTP is 6 digits."""
        if not re.match(r'^\d{6}$', v):
            raise ValueError('OTP must be 6 digits')
        return v


# =============================================================================
# UPDATED: UserResponse now includes restaurant_id and restaurant_name
# =============================================================================
class UserResponse(BaseModel):
    """User data returned after authentication."""
    id: str = Field(..., description="User UUID")
    phone: str = Field(..., description="User phone number")
    name: Optional[str] = Field(None, description="User name")
    is_verified: bool = Field(..., description="Whether user is verified")
    restaurant_id: Optional[str] = Field(None, description="User's restaurant UUID (if they own one)")
    restaurant_name: Optional[str] = Field(None, description="User's restaurant name (if they own one)")
    
    class Config:
        from_attributes = True


class TokenResponse(BaseModel):
    """Response after successful OTP verification."""
    access_token: str = Field(..., description="JWT access token")
    token_type: str = Field(default="bearer", description="Token type")
    user: UserResponse = Field(..., description="User data including restaurant info")


# =============================================================================
# Alternative: If you use dict instead of UserResponse model
# =============================================================================
class TokenResponseDict(BaseModel):
    """Alternative response using dict for user."""
    access_token: str = Field(..., description="JWT access token")
    token_type: str = Field(default="bearer", description="Token type")
    user: dict = Field(..., description="User data as dict")