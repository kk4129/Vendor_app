"""
Address Schemas
Pydantic models for address request/response validation
"""

from datetime import datetime
from typing import Optional, List
from pydantic import BaseModel, Field, field_validator
from enum import Enum
import re


class AddressType(str, Enum):
    """Address type enum - lowercase values to match PostgreSQL"""
    home = "home"
    office = "office"
    other = "other"


# ============================================
# REQUEST SCHEMAS
# ============================================

class AddressCreateRequest(BaseModel):
    """Schema for creating a new address"""
    
    label: str = Field(..., min_length=1, max_length=50, description="Address label (Home, Office, etc.)")
    address_type: AddressType = Field(default=AddressType.home, description="Type of address")
    
    # Optional contact info (defaults to user's info if not provided)
    full_name: Optional[str] = Field(None, max_length=100, description="Recipient name")
    phone: Optional[str] = Field(None, max_length=15, description="Contact phone for delivery")
    
    # Required address fields
    address_line1: str = Field(..., min_length=5, max_length=255, description="Street address, building name")
    address_line2: Optional[str] = Field(None, max_length=255, description="Apartment, floor, landmark")
    city: str = Field(..., min_length=2, max_length=100, description="City name")
    state: str = Field(..., min_length=2, max_length=100, description="State name")
    pincode: str = Field(..., min_length=6, max_length=10, description="Postal/PIN code")
    country: str = Field(default="India", max_length=50, description="Country")
    
    # Optional geolocation
    latitude: Optional[float] = Field(None, ge=-90, le=90, description="Latitude coordinate")
    longitude: Optional[float] = Field(None, ge=-180, le=180, description="Longitude coordinate")
    
    # Delivery preferences
    delivery_instructions: Optional[str] = Field(None, max_length=500, description="Special delivery instructions")
    is_default: bool = Field(default=False, description="Set as default address")

    @field_validator('pincode')
    @classmethod
    def validate_pincode(cls, v: str) -> str:
        """Validate Indian pincode format"""
        if not re.match(r'^\d{6}$', v):
            raise ValueError('Pincode must be 6 digits')
        return v

    @field_validator('phone')
    @classmethod
    def validate_phone(cls, v: Optional[str]) -> Optional[str]:
        """Validate phone number format"""
        if v is None:
            return v
        # Remove spaces and dashes
        cleaned = re.sub(r'[\s\-]', '', v)
        # Check if valid Indian phone (10 digits, optionally with +91)
        if not re.match(r'^(\+91)?[6-9]\d{9}$', cleaned):
            raise ValueError('Invalid phone number format')
        return cleaned

    @field_validator('address_type', mode='before')
    @classmethod
    def normalize_address_type(cls, v):
        """Convert address_type to lowercase"""
        if isinstance(v, str):
            return v.lower()
        return v

    class Config:
        json_schema_extra = {
            "example": {
                "label": "Home",
                "address_type": "home",
                "full_name": "John Doe",
                "phone": "9876543210",
                "address_line1": "123 Main Street, Apartment 4B",
                "address_line2": "Near Central Park",
                "city": "Vijayawada",
                "state": "Andhra Pradesh",
                "pincode": "520001",
                "country": "India",
                "latitude": 16.5062,
                "longitude": 80.6480,
                "delivery_instructions": "Ring the doorbell twice",
                "is_default": True
            }
        }


class AddressUpdateRequest(BaseModel):
    """Schema for updating an existing address"""
    
    label: Optional[str] = Field(None, min_length=1, max_length=50)
    address_type: Optional[AddressType] = None
    full_name: Optional[str] = Field(None, max_length=100)
    phone: Optional[str] = Field(None, max_length=15)
    address_line1: Optional[str] = Field(None, min_length=5, max_length=255)
    address_line2: Optional[str] = Field(None, max_length=255)
    city: Optional[str] = Field(None, min_length=2, max_length=100)
    state: Optional[str] = Field(None, min_length=2, max_length=100)
    pincode: Optional[str] = Field(None, min_length=6, max_length=10)
    country: Optional[str] = Field(None, max_length=50)
    latitude: Optional[float] = Field(None, ge=-90, le=90)
    longitude: Optional[float] = Field(None, ge=-180, le=180)
    delivery_instructions: Optional[str] = Field(None, max_length=500)
    is_default: Optional[bool] = None

    @field_validator('pincode')
    @classmethod
    def validate_pincode(cls, v: Optional[str]) -> Optional[str]:
        if v is None:
            return v
        if not re.match(r'^\d{6}$', v):
            raise ValueError('Pincode must be 6 digits')
        return v

    @field_validator('phone')
    @classmethod
    def validate_phone(cls, v: Optional[str]) -> Optional[str]:
        if v is None:
            return v
        cleaned = re.sub(r'[\s\-]', '', v)
        if not re.match(r'^(\+91)?[6-9]\d{9}$', cleaned):
            raise ValueError('Invalid phone number format')
        return cleaned

    @field_validator('address_type', mode='before')
    @classmethod
    def normalize_address_type(cls, v):
        """Convert address_type to lowercase"""
        if isinstance(v, str):
            return v.lower()
        return v


# ============================================
# RESPONSE SCHEMAS
# ============================================

class AddressResponse(BaseModel):
    """Schema for address response"""
    
    id: str
    user_id: str
    label: str
    address_type: str  # Return as string for simplicity
    full_name: Optional[str] = None
    phone: Optional[str] = None
    address_line1: str
    address_line2: Optional[str] = None
    city: str
    state: str
    pincode: str
    country: str
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    delivery_instructions: Optional[str] = None
    is_default: bool
    is_active: bool
    formatted_address: str  # Computed property
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True

    @classmethod
    def from_orm_with_formatted(cls, address) -> "AddressResponse":
        """Create response from ORM model with formatted address"""
        # Handle address_type - could be string or enum
        addr_type = address.address_type
        if hasattr(addr_type, 'value'):
            addr_type = addr_type.value
        
        return cls(
            id=str(address.id),
            user_id=str(address.user_id),
            label=address.label,
            address_type=addr_type,
            full_name=address.full_name,
            phone=address.phone,
            address_line1=address.address_line1,
            address_line2=address.address_line2,
            city=address.city,
            state=address.state,
            pincode=address.pincode,
            country=address.country,
            latitude=float(address.latitude) if address.latitude else None,
            longitude=float(address.longitude) if address.longitude else None,
            delivery_instructions=address.delivery_instructions,
            is_default=address.is_default,
            is_active=address.is_active,
            formatted_address=address.formatted_address,
            created_at=address.created_at,
            updated_at=address.updated_at,
        )


class AddressListResponse(BaseModel):
    """Schema for list of addresses response"""
    
    addresses: List[AddressResponse]
    total: int
    default_address_id: Optional[str] = None


class AddressDeleteResponse(BaseModel):
    """Schema for address deletion response"""
    
    message: str
    deleted_address_id: str
    was_default: bool


class SetDefaultAddressResponse(BaseModel):
    """Schema for setting default address response"""
    
    message: str
    address_id: str
    previous_default_id: Optional[str] = None