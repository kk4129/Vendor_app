"""
User Management Schemas.

Pydantic models for User API request/response validation.
Following ShopInStreet project conventions.
"""

from pydantic import BaseModel, Field, field_validator
from typing import Optional
from uuid import UUID
from datetime import datetime
import re


# ============================================
# HELPER FUNCTIONS
# ============================================

def normalize_phone(phone: str) -> str:
    """
    Normalize phone number to +91XXXXXXXXXX format.
    
    Accepts:
    - 9876543210 (10 digits)
    - +919876543210
    - 919876543210
    - +91 9876543210
    
    Returns:
    - +919876543210
    """
    # Remove spaces, dashes, and parentheses
    cleaned = re.sub(r'[\s\-\(\)]', '', phone)
    
    # Remove leading + if present
    if cleaned.startswith('+'):
        cleaned = cleaned[1:]
    
    # If starts with 91 and has 12 digits, it's already with country code
    if cleaned.startswith('91') and len(cleaned) == 12:
        return f"+{cleaned}"
    
    # If exactly 10 digits, add +91
    if len(cleaned) == 10 and cleaned.isdigit():
        return f"+91{cleaned}"
    
    # If starts with 0 (trunk prefix), remove it
    if cleaned.startswith('0') and len(cleaned) == 11:
        return f"+91{cleaned[1:]}"
    
    # Return as-is with + prefix if nothing else matches
    return f"+{cleaned}" if not phone.startswith('+') else phone


def validate_indian_phone(phone: str) -> str:
    """
    Validate that phone is a valid Indian mobile number.
    
    Rules:
    - Must be 10 digits (after normalization)
    - Must start with 6, 7, 8, or 9
    """
    normalized = normalize_phone(phone)
    
    # Extract just the 10-digit number
    digits = normalized.replace('+91', '')
    
    if len(digits) != 10:
        raise ValueError('Phone number must be 10 digits')
    
    if not digits.isdigit():
        raise ValueError('Phone number must contain only digits')
    
    if digits[0] not in '6789':
        raise ValueError('Indian mobile numbers must start with 6, 7, 8, or 9')
    
    return normalized


# ============================================
# REQUEST SCHEMAS - SIGNUP
# ============================================

class SignupRequest(BaseModel):
    """
    Request schema for user signup.
    Collects user details and sends OTP for verification.
    """
    name: str = Field(
        ...,
        min_length=2,
        max_length=255,
        description="User's full name",
        examples=["Rajesh Kumar"]
    )
    phone: str = Field(
        ...,
        min_length=10,
        max_length=15,
        description="Phone number (10 digits or with +91 prefix)",
        examples=["9876543210", "+919876543210"]
    )
    email: Optional[str] = Field(
        None,
        max_length=255,
        description="User's email address (optional)",
        examples=["rajesh@example.com"]
    )
    
    @field_validator('phone')
    @classmethod
    def validate_phone(cls, v: str) -> str:
        """Validate and normalize phone number."""
        return validate_indian_phone(v)
    
    @field_validator('email')
    @classmethod
    def validate_email(cls, v: Optional[str]) -> Optional[str]:
        """Validate email format if provided."""
        if v is None or v == "":
            return None
        
        # Basic email validation
        email_pattern = r'^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$'
        if not re.match(email_pattern, v):
            raise ValueError('Invalid email format')
        
        return v.lower().strip()
    
    @field_validator('name')
    @classmethod
    def validate_name(cls, v: str) -> str:
        """Clean and validate name."""
        # Remove extra whitespace
        cleaned = ' '.join(v.split())
        
        # Check for only valid characters
        if not re.match(r'^[a-zA-Z\s\.\-\']+$', cleaned):
            raise ValueError('Name can only contain letters, spaces, periods, hyphens, and apostrophes')
        
        return cleaned


class VerifySignupRequest(BaseModel):
    """
    Request schema for verifying signup OTP.
    Completes the registration process.
    """
    phone: str = Field(
        ...,
        min_length=10,
        max_length=15,
        description="Phone number used during signup",
        examples=["9876543210", "+919876543210"]
    )
    otp: str = Field(
        ...,
        min_length=6,
        max_length=6,
        pattern=r"^\d{6}$",
        description="6-digit OTP received via SMS",
        examples=["123456"]
    )
    
    @field_validator('phone')
    @classmethod
    def validate_phone(cls, v: str) -> str:
        """Validate and normalize phone number."""
        return validate_indian_phone(v)


# ============================================
# REQUEST SCHEMAS - LOGIN
# ============================================

class LoginRequest(BaseModel):
    """
    Request schema for login.
    Sends OTP to registered phone number.
    """
    phone: str = Field(
        ...,
        min_length=10,
        max_length=15,
        description="Registered phone number",
        examples=["9876543210", "+919876543210"]
    )
    
    @field_validator('phone')
    @classmethod
    def validate_phone(cls, v: str) -> str:
        """Validate and normalize phone number."""
        return validate_indian_phone(v)


class VerifyLoginRequest(BaseModel):
    """
    Request schema for verifying login OTP.
    Completes authentication.
    """
    phone: str = Field(
        ...,
        min_length=10,
        max_length=15,
        description="Phone number used during login request",
        examples=["9876543210", "+919876543210"]
    )
    otp: str = Field(
        ...,
        min_length=6,
        max_length=6,
        pattern=r"^\d{6}$",
        description="6-digit OTP received via SMS",
        examples=["123456"]
    )
    
    @field_validator('phone')
    @classmethod
    def validate_phone(cls, v: str) -> str:
        """Validate and normalize phone number."""
        return validate_indian_phone(v)


# ============================================
# REQUEST SCHEMAS - PROFILE
# ============================================

class UserProfileUpdate(BaseModel):
    """Request schema for updating user profile."""
    name: Optional[str] = Field(
        None,
        min_length=2,
        max_length=255,
        description="User's full name",
        examples=["Rajesh Kumar"]
    )
    email: Optional[str] = Field(
        None,
        max_length=255,
        description="User's email address",
        examples=["rajesh@example.com"]
    )
    
    @field_validator('email')
    @classmethod
    def validate_email(cls, v: Optional[str]) -> Optional[str]:
        """Validate email format if provided."""
        if v is None or v == "":
            return None
        
        email_pattern = r'^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$'
        if not re.match(email_pattern, v):
            raise ValueError('Invalid email format')
        
        return v.lower().strip()
    
    @field_validator('name')
    @classmethod
    def validate_name(cls, v: Optional[str]) -> Optional[str]:
        """Clean and validate name."""
        if v is None or v == "":
            return None
        
        cleaned = ' '.join(v.split())
        
        if not re.match(r'^[a-zA-Z\s\.\-\']+$', cleaned):
            raise ValueError('Name can only contain letters, spaces, periods, hyphens, and apostrophes')
        
        return cleaned


# ============================================
# RESPONSE SCHEMAS
# ============================================

class SignupResponse(BaseModel):
    """Response schema after initiating signup."""
    message: str = Field(
        default="OTP sent successfully. Please verify to complete registration.",
        description="Status message"
    )
    phone: str = Field(
        ...,
        description="Normalized phone number with +91 prefix"
    )
    expires_in: int = Field(
        default=300,
        description="OTP expiration time in seconds (5 minutes)"
    )


class LoginResponse(BaseModel):
    """Response schema after initiating login."""
    message: str = Field(
        default="OTP sent successfully. Please verify to login.",
        description="Status message"
    )
    phone: str = Field(
        ...,
        description="Normalized phone number with +91 prefix"
    )
    expires_in: int = Field(
        default=300,
        description="OTP expiration time in seconds (5 minutes)"
    )


class UserResponse(BaseModel):
    """User data returned in responses."""
    id: UUID = Field(..., description="User's unique identifier")
    phone: str = Field(..., description="User's phone number")
    name: Optional[str] = Field(None, description="User's name")
    email: Optional[str] = Field(None, description="User's email")
    is_active: bool = Field(..., description="Whether account is active")
    is_verified: bool = Field(..., description="Whether phone is verified")
    loyalty_points: int = Field(default=0, description="Current loyalty points balance")
    created_at: Optional[datetime] = Field(None, description="Account creation timestamp")
    last_login_at: Optional[datetime] = Field(None, description="Last login timestamp")
    
    class Config:
        from_attributes = True


class AuthResponse(BaseModel):
    """Response schema after successful authentication (signup or login)."""
    access_token: str = Field(
        ...,
        description="JWT access token for authentication"
    )
    token_type: str = Field(
        default="bearer",
        description="Token type (always 'bearer')"
    )
    expires_in: int = Field(
        default=604800,
        description="Token expiration time in seconds (7 days)"
    )
    user: UserResponse = Field(
        ...,
        description="User details"
    )


class ProfileResponse(BaseModel):
    """Response schema for user profile."""
    user: UserResponse = Field(..., description="User details")
    restaurants_count: int = Field(
        default=0,
        description="Number of restaurants owned by user"
    )
    orders_count: int = Field(
        default=0,
        description="Total orders placed by user"
    )


class ProfileUpdateResponse(BaseModel):
    """Response schema after profile update."""
    message: str = Field(
        default="Profile updated successfully",
        description="Status message"
    )
    user: UserResponse = Field(..., description="Updated user details")


class LogoutResponse(BaseModel):
    """Response schema for logout."""
    message: str = Field(
        default="Logged out successfully",
        description="Status message"
    )


class MessageResponse(BaseModel):
    """Generic message response."""
    message: str = Field(..., description="Status message")
    success: bool = Field(default=True, description="Operation success status")


class ErrorResponse(BaseModel):
    """Error response schema."""
    detail: str = Field(..., description="Error message")
    error_code: Optional[str] = Field(None, description="Error code for client handling")