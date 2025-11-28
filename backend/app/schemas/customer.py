"""
Customer schemas (request/response models).
"""

from pydantic import BaseModel, Field, field_validator
from typing import Optional, List, Dict, Any
from datetime import datetime
from decimal import Decimal
from uuid import UUID
import re


# ========================================
# VALIDATION HELPERS
# ========================================

def normalize_phone(phone: str) -> str:
    """
    Utility function to normalize phone numbers.
    Can be used in API endpoints.
    """
    phone_digits = re.sub(r'\D', '', phone)
    
    if phone_digits.startswith('91') and len(phone_digits) == 12:
        phone_digits = phone_digits[2:]
    
    if len(phone_digits) != 10:
        raise ValueError(f'Phone number must be 10 digits, got {len(phone_digits)}')
    
    if phone_digits[0] not in ['6', '7', '8', '9']:
        raise ValueError('Phone number must start with 6, 7, 8, or 9')
    
    return phone_digits


# ========================================
# REQUEST SCHEMAS (Input)
# ========================================

class CustomerSync(BaseModel):
    """
    Data from order to sync/create customer.
    Used internally when order is created.
    """
    restaurant_id: UUID
    phone: str = Field(..., min_length=10, max_length=20)
    name: Optional[str] = Field(None, max_length=255)
    email: Optional[str] = None
    order_type: str  # dine_in, takeaway, delivery
    delivery_address: Optional[str] = None
    order_amount: Decimal = Field(..., ge=0)
    
    @field_validator('phone')
    @classmethod
    def validate_phone(cls, v):
        phone_digits = re.sub(r'\D', '', v)
        if phone_digits.startswith('91') and len(phone_digits) == 12:
            phone_digits = phone_digits[2:]
        if len(phone_digits) != 10:
            raise ValueError('Phone number must be 10 digits')
        if phone_digits[0] not in ['6', '7', '8', '9']:
            raise ValueError('Phone number must start with 6, 7, 8, or 9')
        return phone_digits
    
    @field_validator('name')
    @classmethod
    def validate_name(cls, v):
        if v is not None:
            v = v.strip()
            if len(v) < 2:
                raise ValueError('Name must be at least 2 characters')
        return v


class CustomerSearch(BaseModel):
    """Request to search customer by phone"""
    restaurant_id: UUID
    phone: str = Field(..., min_length=10, max_length=20)


class CustomerFilters(BaseModel):
    """Query parameters for filtering customers"""
    search: Optional[str] = Field(None, description="Search by phone or name")
    segment: Optional[str] = Field(None, description="Filter by segment: vip, regular, new, at_risk, casual")
    sort_by: str = Field("last_order_date", description="Sort by: last_order_date, total_spent, total_orders")
    limit: int = Field(50, ge=1, le=200, description="Results per page")


# ========================================
# RESPONSE SCHEMAS (Output)
# ========================================

class CustomerListResponse(BaseModel):
    """
    Minimal customer info for list views.
    Used in GET /customers endpoint.
    """
    id: UUID
    phone: str
    name: Optional[str] = None
    email: Optional[str] = None
    total_orders: int = 0
    total_spent: Optional[Decimal] = None
    average_order_value: Optional[Decimal] = None
    first_order_date: Optional[datetime] = None
    last_order_date: Optional[datetime] = None
    
    # Computed properties from model
    segment: Optional[str] = "casual"
    days_since_last_order: Optional[int] = 9999
    is_active: Optional[bool] = False
    is_vip: Optional[bool] = False
    is_new: Optional[bool] = True
    is_regular: Optional[bool] = False
    
    class Config:
        from_attributes = True


class CustomerDetailResponse(BaseModel):
    """
    Full customer profile.
    Used in GET /customers/detail/{id} endpoint.
    """
    id: UUID
    restaurant_id: UUID
    phone: str
    name: Optional[str] = None
    email: Optional[str] = None
    
    # Stats
    total_orders: int = 0
    total_spent: Optional[Decimal] = None
    average_order_value: Optional[Decimal] = None
    first_order_date: Optional[datetime] = None
    last_order_date: Optional[datetime] = None
    
    # Preferences (from JSONB fields)
    favorite_items: Optional[List[Dict[str, Any]]] = []
    delivery_addresses: Optional[List[Dict[str, Any]]] = []
    
    # Computed fields from model @property
    segment: Optional[str] = "casual"
    days_since_last_order: Optional[int] = 9999
    is_active: Optional[bool] = False
    is_vip: Optional[bool] = False
    is_new: Optional[bool] = True
    is_regular: Optional[bool] = False
    is_at_risk: Optional[bool] = False
    is_churned: Optional[bool] = False
    
    # Timestamps
    created_at: Optional[datetime] = None
    updated_at: Optional[datetime] = None
    
    class Config:
        from_attributes = True


class CustomerSearchResponse(BaseModel):
    """
    Quick search result for POS.
    Used in GET /customers/search endpoint.
    """
    found: bool
    customer: Optional[CustomerListResponse] = None
    message: str


class CustomerSyncResponse(BaseModel):
    """Response after syncing customer from order"""
    success: bool
    customer_id: Optional[UUID] = None  # ← CRITICAL: Made Optional
    is_new_customer: bool = False
    message: str


class CustomerDashboard(BaseModel):
    """
    Customer analytics dashboard.
    Used in GET /customers/dashboard/{restaurant_id}
    """
    # Counts
    total_customers: int = 0
    new_customers: int = 0
    vip_customers: int = 0
    regular_customers: int = 0
    at_risk_customers: int = 0
    casual_customers: int = 0
    
    # Financial
    total_revenue: float = 0.0
    average_customer_value: float = 0.0
    
    # Growth (optional)
    new_customers_this_week: int = 0
    new_customers_this_month: int = 0
