"""
Table Management Models
SQLAlchemy models for tables, floors, sessions, and reservations

Updated: December 11, 2025 - Added Floor model
"""
from sqlalchemy import Column, String, Integer, DECIMAL, TIMESTAMP, Boolean, Text, ForeignKey, UniqueConstraint
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import relationship
from datetime import datetime
import uuid

from app.db.base import BaseModel


class Floor(BaseModel):
    """Restaurant floor/section model"""
    __tablename__ = "floors"
    
    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    restaurant_id = Column(UUID(as_uuid=True), ForeignKey("restaurants.id", ondelete="CASCADE"), nullable=False)
    
    name = Column(String(100), nullable=False)
    display_order = Column(Integer, nullable=False, default=0)
    is_active = Column(Boolean, nullable=False, default=True)
    
    # Relationships
    restaurant = relationship("Restaurant", back_populates="floors")
    
    # Unique constraint - floor name must be unique per restaurant
    __table_args__ = (
        UniqueConstraint('restaurant_id', 'name', name='uq_restaurant_floor_name'),
    )


class Table(BaseModel):
    """Restaurant table model"""
    __tablename__ = "tables"
    
    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    restaurant_id = Column(UUID(as_uuid=True), ForeignKey("restaurants.id", ondelete="CASCADE"), nullable=False)
    
    # Simple identification
    number = Column(String(10), nullable=False)
    capacity = Column(Integer, nullable=False)
    floor = Column(String(50), nullable=True)
    
    # Visual position
    x = Column(DECIMAL(10, 2), nullable=True)
    y = Column(DECIMAL(10, 2), nullable=True)
    
    # Current status
    status = Column(String(20), nullable=False, default="available")
    
    # Currently assigned
    current_bill = Column(DECIMAL(10, 2), default=0)
    current_guests = Column(Integer, nullable=True)
    occupied_since = Column(TIMESTAMP, nullable=True)
    
    is_active = Column(Boolean, nullable=False, default=True)
    
    # Relationships
    restaurant = relationship("Restaurant", back_populates="tables")
    sessions = relationship("TableSession", back_populates="table", cascade="all, delete-orphan")
    reservations = relationship("Reservation", back_populates="table")
    
    # Unique constraint
    __table_args__ = (
        UniqueConstraint('restaurant_id', 'number', name='uq_restaurant_table_number'),
    )
    
    @property
    def is_available(self):
        return self.status == "available"
    
    @property
    def occupied_duration(self):
        if self.occupied_since:
            return int((datetime.now() - self.occupied_since).total_seconds() / 60)
        return 0
    
    @property
    def needs_attention(self):
        return self.occupied_duration > 90


class TableSession(BaseModel):
    """Table dining session"""
    __tablename__ = "table_sessions"
    
    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    restaurant_id = Column(UUID(as_uuid=True), ForeignKey("restaurants.id", ondelete="CASCADE"), nullable=False)
    table_id = Column(UUID(as_uuid=True), ForeignKey("tables.id", ondelete="CASCADE"), nullable=False)
    
    # When & Who
    seated_at = Column(TIMESTAMP, nullable=False, default=datetime.utcnow)
    completed_at = Column(TIMESTAMP, nullable=True)
    guest_count = Column(Integer, nullable=True)
    waiter_id = Column(UUID(as_uuid=True), nullable=True)
    
    # Money
    total_amount = Column(DECIMAL(10, 2), default=0)
    payment_status = Column(String(20), default="pending")
    
    # Status
    status = Column(String(20), nullable=False, default="active")
    
    # Relationships
    restaurant = relationship("Restaurant")
    table = relationship("Table", back_populates="sessions")
    
    @property
    def duration_minutes(self):
        end_time = self.completed_at or datetime.now()
        return int((end_time - self.seated_at).total_seconds() / 60)
    
    @property
    def is_active(self):
        return self.status == "active"


class Reservation(BaseModel):
    """Table reservation"""
    __tablename__ = "reservations"
    
    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    restaurant_id = Column(UUID(as_uuid=True), ForeignKey("restaurants.id", ondelete="CASCADE"), nullable=False)
    table_id = Column(UUID(as_uuid=True), ForeignKey("tables.id", ondelete="SET NULL"), nullable=True)
    
    # Customer
    customer_name = Column(String(255), nullable=False)
    customer_phone = Column(String(20), nullable=False)
    guest_count = Column(Integer, nullable=False)
    
    # When
    reservation_datetime = Column(TIMESTAMP, nullable=False)
    
    # Status
    status = Column(String(20), nullable=False, default="confirmed")
    
    # Reminders
    sms_sent = Column(Boolean, default=False)
    sms_sent_at = Column(TIMESTAMP, nullable=True)
    
    # Notes
    special_requests = Column(Text, nullable=True)
    
    # Relationships
    restaurant = relationship("Restaurant")
    table = relationship("Table", back_populates="reservations")
    
    @property
    def is_upcoming(self):
        return self.reservation_datetime > datetime.now() and self.status == "confirmed"
    
    @property
    def is_today(self):
        return self.reservation_datetime.date() == datetime.now().date()
    
    @property
    def hours_until_reservation(self):
        if self.reservation_datetime > datetime.now():
            return (self.reservation_datetime - datetime.now()).total_seconds() / 3600
        return 0