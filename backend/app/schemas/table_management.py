"""
Table Management Schemas
Pydantic schemas for request/response validation
"""
from pydantic import BaseModel, Field, field_validator
from typing import Optional, List
from datetime import datetime
from decimal import Decimal
import uuid


# ============================================
# TABLE SCHEMAS
# ============================================

class TableBase(BaseModel):
    """Base table schema"""
    number: str = Field(..., min_length=1, max_length=10)
    capacity: int = Field(..., ge=1, le=20)
    floor: Optional[str] = Field(None, max_length=50)
    x: Optional[Decimal] = None
    y: Optional[Decimal] = None


class TableCreate(TableBase):
    """Create table request"""
    restaurant_id: uuid.UUID


class TableUpdate(BaseModel):
    """Update table request"""
    number: Optional[str] = Field(None, min_length=1, max_length=10)
    capacity: Optional[int] = Field(None, ge=1, le=20)
    floor: Optional[str] = Field(None, max_length=50)
    x: Optional[Decimal] = None
    y: Optional[Decimal] = None
    is_active: Optional[bool] = None


class TablePositionUpdate(BaseModel):
    """Update table position"""
    x: Decimal
    y: Decimal


class TableStatusUpdate(BaseModel):
    """Update table status"""
    status: str = Field(..., pattern="^(available|occupied|reserved|cleaning|offline)$")


class TableResponse(TableBase):
    """Table response"""
    id: uuid.UUID
    restaurant_id: uuid.UUID
    status: str
    current_bill: Decimal
    current_guests: Optional[int]
    occupied_since: Optional[datetime]
    is_active: bool
    is_available: bool
    occupied_duration: int
    needs_attention: bool
    created_at: datetime
    updated_at: datetime
    
    class Config:
        from_attributes = True


# ============================================
# SESSION SCHEMAS
# ============================================

class SessionStart(BaseModel):
    """Start a table session"""
    table_id: uuid.UUID
    guest_count: int = Field(..., ge=1, le=20)
    waiter_id: Optional[uuid.UUID] = None


class SessionComplete(BaseModel):
    """Complete a session"""
    total_amount: Optional[Decimal] = None
    payment_status: Optional[str] = "paid"


class SessionResponse(BaseModel):
    """Session response"""
    id: uuid.UUID
    restaurant_id: uuid.UUID
    table_id: uuid.UUID
    seated_at: datetime
    completed_at: Optional[datetime]
    guest_count: Optional[int]
    waiter_id: Optional[uuid.UUID]
    total_amount: Decimal
    payment_status: str
    status: str
    duration_minutes: int
    is_active: bool
    created_at: datetime
    updated_at: datetime
    
    class Config:
        from_attributes = True


# ============================================
# RESERVATION SCHEMAS
# ============================================

class ReservationCreate(BaseModel):
    """Create reservation"""
    restaurant_id: uuid.UUID
    table_id: Optional[uuid.UUID] = None
    customer_name: str = Field(..., min_length=1, max_length=255)
    customer_phone: str = Field(..., min_length=10, max_length=20)
    guest_count: int = Field(..., ge=1, le=20)
    reservation_datetime: datetime
    special_requests: Optional[str] = None


class ReservationUpdate(BaseModel):
    """Update reservation"""
    table_id: Optional[uuid.UUID] = None
    customer_name: Optional[str] = Field(None, min_length=1, max_length=255)
    customer_phone: Optional[str] = Field(None, min_length=10, max_length=20)
    guest_count: Optional[int] = Field(None, ge=1, le=20)
    reservation_datetime: Optional[datetime] = None
    status: Optional[str] = None
    special_requests: Optional[str] = None


class ReservationResponse(BaseModel):
    """Reservation response"""
    id: uuid.UUID
    restaurant_id: uuid.UUID
    table_id: Optional[uuid.UUID]
    customer_name: str
    customer_phone: str
    guest_count: int
    reservation_datetime: datetime
    status: str
    sms_sent: bool
    sms_sent_at: Optional[datetime]
    special_requests: Optional[str]
    is_upcoming: bool
    is_today: bool
    hours_until_reservation: float
    created_at: datetime
    updated_at: datetime
    
    class Config:
        from_attributes = True


# ============================================
# DASHBOARD SCHEMAS
# ============================================

class TableDashboardResponse(BaseModel):
    """Table dashboard summary"""
    total_tables: int
    available_tables: int
    occupied_tables: int
    reserved_tables: int
    tables_needing_cleaning: int
    current_occupancy_rate: float
    active_sessions: int
    todays_revenue: Decimal
    average_dining_time: int


    """
Floor Schemas - Add these to your existing table_management schemas file
Location: app/schemas/table_management.py

Add these classes to your existing schemas file
"""

from pydantic import BaseModel, Field
from typing import Optional
from datetime import datetime
import uuid


# ============================================
# FLOOR SCHEMAS - Add to table_management.py
# ============================================

class FloorBase(BaseModel):
    """Base floor schema"""
    name: str = Field(..., min_length=1, max_length=100)
    display_order: Optional[int] = 0
    is_active: Optional[bool] = True


class FloorCreate(FloorBase):
    """Schema for creating a floor"""
    restaurant_id: uuid.UUID


class FloorUpdate(BaseModel):
    """Schema for updating a floor"""
    name: Optional[str] = Field(None, min_length=1, max_length=100)
    display_order: Optional[int] = None
    is_active: Optional[bool] = None


class FloorResponse(FloorBase):
    """Schema for floor response"""
    id: uuid.UUID
    restaurant_id: uuid.UUID
    table_count: Optional[int] = 0  # Computed field
    created_at: datetime
    updated_at: datetime
    
    class Config:
        from_attributes = True


class FloorWithTables(FloorResponse):
    """Floor with table count"""
    table_count: int = 0
    total_capacity: int = 0