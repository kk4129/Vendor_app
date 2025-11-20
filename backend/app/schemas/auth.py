"""
Authentication schemas (request/response models).
Pydantic models for API validation.
"""

from pydantic import BaseModel, Field, field_validator
from app.utils.phone import validate_indian_phone, normalize_phone


class SendOTPRequest(BaseModel):
    """Request body for sending OTP."""
    phone: str = Field(..., description="Indian phone number")
    
    @field_validator("phone")
    @classmethod
    def validate_phone(cls, v: str) -> str:
        """Validate and normalize phone number."""
        if not validate_indian_phone(v):
            raise ValueError("Invalid Indian phone number")
        return normalize_phone(v)


class SendOTPResponse(BaseModel):
    """Response after sending OTP."""
    message: str
    phone: str


class VerifyOTPRequest(BaseModel):
    """Request body for verifying OTP."""
    phone: str = Field(..., description="Indian phone number")
    otp: str = Field(..., min_length=6, max_length=6, description="6-digit OTP")
    
    @field_validator("phone")
    @classmethod
    def validate_phone(cls, v: str) -> str:
        """Validate and normalize phone number."""
        if not validate_indian_phone(v):
            raise ValueError("Invalid Indian phone number")
        return normalize_phone(v)


class TokenResponse(BaseModel):
    """Response after successful authentication."""
    access_token: str
    token_type: str = "bearer"
    user: dict


class ErrorResponse(BaseModel):
    """Error response."""
    detail: str