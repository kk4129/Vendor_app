"""
Table Management API Endpoints
FastAPI routes for table management, sessions, and reservations
"""
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func, and_, or_
from typing import List, Optional
from datetime import datetime, date, timedelta
import uuid

from app.db.session import get_db
from app.core.dependencies import get_current_user
from app.models.user import User
from app.models.table_management import Table, TableSession, Reservation
from app.schemas.table_management import (
    TableCreate, TableUpdate, TableResponse, TablePositionUpdate, TableStatusUpdate,
    SessionStart, SessionComplete, SessionResponse,
    ReservationCreate, ReservationUpdate, ReservationResponse,
    TableDashboardResponse
)

router = APIRouter()


# ============================================
# TABLE ENDPOINTS
# ============================================

@router.post("/tables", response_model=TableResponse, status_code=201)
async def create_table(
    table: TableCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Create a new table"""
    new_table = Table(**table.model_dump())
    db.add(new_table)
    await db.commit()
    await db.refresh(new_table)
    return new_table


@router.get("/tables/{restaurant_id}", response_model=List[TableResponse])
async def get_tables(
    restaurant_id: uuid.UUID,
    floor: Optional[str] = Query(None),
    status: Optional[str] = Query(None),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Get all tables for a restaurant"""
    query = select(Table).where(
        and_(
            Table.restaurant_id == restaurant_id,
            Table.is_active == True
        )
    )
    
    if floor:
        query = query.where(Table.floor == floor)
    if status:
        query = query.where(Table.status == status)
    
    result = await db.execute(query.order_by(Table.number))
    tables = result.scalars().all()
    return tables


@router.get("/tables/detail/{table_id}", response_model=TableResponse)
async def get_table(
    table_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Get single table"""
    result = await db.execute(
        select(Table).where(Table.id == table_id)
    )
    table = result.scalar_one_or_none()
    
    if not table:
        raise HTTPException(status_code=404, detail="Table not found")
    
    return table


@router.put("/tables/{table_id}", response_model=TableResponse)
async def update_table(
    table_id: uuid.UUID,
    table_update: TableUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Update table"""
    result = await db.execute(
        select(Table).where(Table.id == table_id)
    )
    table = result.scalar_one_or_none()
    
    if not table:
        raise HTTPException(status_code=404, detail="Table not found")
    
    update_data = table_update.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        setattr(table, field, value)
    
    await db.commit()
    await db.refresh(table)
    return table


@router.delete("/tables/{table_id}", status_code=204)
async def delete_table(
    table_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Delete table"""
    result = await db.execute(
        select(Table).where(Table.id == table_id)
    )
    table = result.scalar_one_or_none()
    
    if not table:
        raise HTTPException(status_code=404, detail="Table not found")
    
    await db.delete(table)
    await db.commit()
    return None


@router.put("/tables/{table_id}/position", response_model=TableResponse)
async def update_table_position(
    table_id: uuid.UUID,
    position: TablePositionUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Update table visual position"""
    result = await db.execute(
        select(Table).where(Table.id == table_id)
    )
    table = result.scalar_one_or_none()
    
    if not table:
        raise HTTPException(status_code=404, detail="Table not found")
    
    table.x = position.x
    table.y = position.y
    
    await db.commit()
    await db.refresh(table)
    return table


@router.put("/tables/{table_id}/status", response_model=TableResponse)
async def update_table_status(
    table_id: uuid.UUID,
    status_update: TableStatusUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Update table status"""
    result = await db.execute(
        select(Table).where(Table.id == table_id)
    )
    table = result.scalar_one_or_none()
    
    if not table:
        raise HTTPException(status_code=404, detail="Table not found")
    
    table.status = status_update.status
    
    # Clear occupied fields if becoming available
    if status_update.status == "available":
        table.current_bill = 0
        table.current_guests = None
        table.occupied_since = None
    
    await db.commit()
    await db.refresh(table)
    return table


@router.get("/tables/{restaurant_id}/available", response_model=List[TableResponse])
async def get_available_tables(
    restaurant_id: uuid.UUID,
    guest_count: Optional[int] = Query(None, ge=1),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Get available tables, optionally filtered by capacity"""
    query = select(Table).where(
        and_(
            Table.restaurant_id == restaurant_id,
            Table.status == "available",
            Table.is_active == True
        )
    )
    
    if guest_count:
        query = query.where(Table.capacity >= guest_count)
    
    result = await db.execute(query.order_by(Table.capacity))
    tables = result.scalars().all()
    return tables


# ============================================
# SESSION ENDPOINTS
# ============================================

@router.post("/sessions/start", response_model=SessionResponse, status_code=201)
async def start_session(
    session_data: SessionStart,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Seat customers (start session)"""
    # Get table
    result = await db.execute(
        select(Table).where(Table.id == session_data.table_id)
    )
    table = result.scalar_one_or_none()
    
    if not table:
        raise HTTPException(status_code=404, detail="Table not found")
    
    if table.status != "available":
        raise HTTPException(status_code=400, detail=f"Table is {table.status}, not available")
    
    # Create session
    new_session = TableSession(
        restaurant_id=table.restaurant_id,
        table_id=session_data.table_id,
        guest_count=session_data.guest_count,
        waiter_id=session_data.waiter_id
    )
    db.add(new_session)
    
    # Update table status
    table.status = "occupied"
    table.current_guests = session_data.guest_count
    table.occupied_since = datetime.now()
    
    await db.commit()
    await db.refresh(new_session)
    return new_session


@router.post("/sessions/{session_id}/complete", response_model=SessionResponse)
async def complete_session(
    session_id: uuid.UUID,
    completion: SessionComplete,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Complete session (payment done)"""
    result = await db.execute(
        select(TableSession).where(TableSession.id == session_id)
    )
    session = result.scalar_one_or_none()
    
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")
    
    if session.status != "active":
        raise HTTPException(status_code=400, detail="Session already completed")
    
    # Update session
    session.status = "completed"
    session.completed_at = datetime.now()
    if completion.total_amount:
        session.total_amount = completion.total_amount
    if completion.payment_status:
        session.payment_status = completion.payment_status
    
    # Update table status to cleaning
    result = await db.execute(
        select(Table).where(Table.id == session.table_id)
    )
    table = result.scalar_one_or_none()
    if table:
        table.status = "cleaning"
        table.current_bill = 0
        table.current_guests = None
        table.occupied_since = None
    
    await db.commit()
    await db.refresh(session)
    return session


@router.get("/sessions/active/{restaurant_id}", response_model=List[SessionResponse])
async def get_active_sessions(
    restaurant_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Get all active sessions"""
    result = await db.execute(
        select(TableSession).where(
            and_(
                TableSession.restaurant_id == restaurant_id,
                TableSession.status == "active"
            )
        ).order_by(TableSession.seated_at)
    )
    sessions = result.scalars().all()
    return sessions


@router.get("/sessions/{session_id}", response_model=SessionResponse)
async def get_session(
    session_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Get session details"""
    result = await db.execute(
        select(TableSession).where(TableSession.id == session_id)
    )
    session = result.scalar_one_or_none()
    
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")
    
    return session


# ============================================
# RESERVATION ENDPOINTS
# ============================================

@router.post("/reservations", response_model=ReservationResponse, status_code=201)
async def create_reservation(
    reservation: ReservationCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Create reservation"""
    new_reservation = Reservation(**reservation.model_dump())
    db.add(new_reservation)
    await db.commit()
    await db.refresh(new_reservation)
    return new_reservation


@router.get("/reservations/{restaurant_id}", response_model=List[ReservationResponse])
async def get_reservations(
    restaurant_id: uuid.UUID,
    status: Optional[str] = Query(None),
    date: Optional[date] = Query(None),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Get reservations"""
    query = select(Reservation).where(Reservation.restaurant_id == restaurant_id)
    
    if status:
        query = query.where(Reservation.status == status)
    if date:
        start = datetime.combine(date, datetime.min.time())
        end = datetime.combine(date, datetime.max.time())
        query = query.where(
            and_(
                Reservation.reservation_datetime >= start,
                Reservation.reservation_datetime <= end
            )
        )
    
    result = await db.execute(query.order_by(Reservation.reservation_datetime))
    reservations = result.scalars().all()
    return reservations


@router.get("/reservations/today/{restaurant_id}", response_model=List[ReservationResponse])
async def get_todays_reservations(
    restaurant_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Get today's reservations"""
    today = date.today()
    start = datetime.combine(today, datetime.min.time())
    end = datetime.combine(today, datetime.max.time())
    
    result = await db.execute(
        select(Reservation).where(
            and_(
                Reservation.restaurant_id == restaurant_id,
                Reservation.reservation_datetime >= start,
                Reservation.reservation_datetime <= end,
                Reservation.status.in_(["confirmed", "seated"])
            )
        ).order_by(Reservation.reservation_datetime)
    )
    reservations = result.scalars().all()
    return reservations


@router.put("/reservations/{reservation_id}", response_model=ReservationResponse)
async def update_reservation(
    reservation_id: uuid.UUID,
    reservation_update: ReservationUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Update reservation"""
    result = await db.execute(
        select(Reservation).where(Reservation.id == reservation_id)
    )
    reservation = result.scalar_one_or_none()
    
    if not reservation:
        raise HTTPException(status_code=404, detail="Reservation not found")
    
    update_data = reservation_update.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        setattr(reservation, field, value)
    
    await db.commit()
    await db.refresh(reservation)
    return reservation


@router.delete("/reservations/{reservation_id}", status_code=204)
async def cancel_reservation(
    reservation_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Cancel reservation"""
    result = await db.execute(
        select(Reservation).where(Reservation.id == reservation_id)
    )
    reservation = result.scalar_one_or_none()
    
    if not reservation:
        raise HTTPException(status_code=404, detail="Reservation not found")
    
    reservation.status = "cancelled"
    await db.commit()
    return None


@router.put("/reservations/{reservation_id}/mark-seated", response_model=ReservationResponse)
async def mark_reservation_seated(
    reservation_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Mark reservation as seated"""
    result = await db.execute(
        select(Reservation).where(Reservation.id == reservation_id)
    )
    reservation = result.scalar_one_or_none()
    
    if not reservation:
        raise HTTPException(status_code=404, detail="Reservation not found")
    
    reservation.status = "seated"
    await db.commit()
    await db.refresh(reservation)
    return reservation


# ============================================
# DASHBOARD / ANALYTICS
# ============================================

@router.get("/dashboard/{restaurant_id}", response_model=TableDashboardResponse)
async def get_table_dashboard(
    restaurant_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Get table management dashboard"""
    # Get all tables
    result = await db.execute(
        select(Table).where(
            and_(
                Table.restaurant_id == restaurant_id,
                Table.is_active == True
            )
        )
    )
    tables = result.scalars().all()
    
    total_tables = len(tables)
    available_tables = sum(1 for t in tables if t.status == "available")
    occupied_tables = sum(1 for t in tables if t.status == "occupied")
    reserved_tables = sum(1 for t in tables if t.status == "reserved")
    cleaning_tables = sum(1 for t in tables if t.status == "cleaning")
    
    occupancy_rate = (occupied_tables / total_tables * 100) if total_tables > 0 else 0
    
    # Get active sessions
    result = await db.execute(
        select(func.count(TableSession.id)).where(
            and_(
                TableSession.restaurant_id == restaurant_id,
                TableSession.status == "active"
            )
        )
    )
    active_sessions = result.scalar() or 0
    
    # Today's revenue
    today_start = datetime.combine(date.today(), datetime.min.time())
    result = await db.execute(
        select(func.sum(TableSession.total_amount)).where(
            and_(
                TableSession.restaurant_id == restaurant_id,
                TableSession.completed_at >= today_start,
                TableSession.status == "completed"
            )
        )
    )
    todays_revenue = result.scalar() or 0
    
    # Average dining time
    result = await db.execute(
        select(func.avg(
            func.extract('epoch', TableSession.completed_at - TableSession.seated_at) / 60
        )).where(
            and_(
                TableSession.restaurant_id == restaurant_id,
                TableSession.completed_at.isnot(None),
                TableSession.completed_at >= today_start
            )
        )
    )
    avg_time = result.scalar() or 0
    
    return TableDashboardResponse(
        total_tables=total_tables,
        available_tables=available_tables,
        occupied_tables=occupied_tables,
        reserved_tables=reserved_tables,
        tables_needing_cleaning=cleaning_tables,
        current_occupancy_rate=round(occupancy_rate, 1),
        active_sessions=active_sessions,
        todays_revenue=todays_revenue,
        average_dining_time=int(avg_time)
    )