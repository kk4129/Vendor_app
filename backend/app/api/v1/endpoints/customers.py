"""
Customer endpoints.
Manage restaurant-specific customer records.
"""

from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func, desc, or_, and_
from typing import List, Optional
from uuid import UUID
from datetime import datetime

from app.db.session import get_db
from app.core.dependencies import get_current_user
from app.models.user import User
from app.models.customer import Customer
from app.models.order import Order
from app.models.restaurant import Restaurant
from app.schemas.customer import (
    CustomerSync,
    CustomerListResponse,
    CustomerDetailResponse,
    CustomerSearchResponse,
    CustomerSyncResponse,
    CustomerDashboard,
    normalize_phone
)

router = APIRouter()


# ========================================
# 1. GET ALL CUSTOMERS (with filters)
# ========================================
@router.get("/{restaurant_id}", response_model=List[CustomerListResponse])
async def get_customers(
    restaurant_id: UUID,
    search: Optional[str] = Query(None, description="Search by phone or name"),
    segment: Optional[str] = Query(None, description="Filter by segment: vip, regular, new, at_risk, casual"),
    sort_by: str = Query("last_order_date", description="Sort by: last_order_date, total_spent, total_orders"),
    limit: int = Query(50, ge=1, le=200, description="Max results"),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """
    Get all customers for a restaurant with filters.
    Auto-populated from orders, no manual creation needed.
    
    **Segments:**
    - `new`: < 3 orders
    - `vip`: > ₹10,000 spent
    - `regular`: 5+ orders
    - `at_risk`: No order in 30+ days
    - `casual`: Others
    """
    # Base query
    query = select(Customer).where(Customer.restaurant_id == restaurant_id)
    
    # Search filter (phone or name)
    if search:
        search_pattern = f"%{search}%"
        query = query.where(
            or_(
                Customer.phone.ilike(search_pattern),
                Customer.name.ilike(search_pattern)
            )
        )
    
    # Sorting
    if sort_by == "total_spent":
        query = query.order_by(desc(Customer.total_spent))
    elif sort_by == "total_orders":
        query = query.order_by(desc(Customer.total_orders))
    else:  # default: last_order_date
        query = query.order_by(desc(Customer.last_order_date))
    
    query = query.limit(limit)
    
    # Execute query
    result = await db.execute(query)
    customers = result.scalars().all()
    
    # Filter by segment (done in Python since it's a computed property)
    if segment:
        customers = [c for c in customers if c.segment == segment]
    
    return customers


# ========================================
# 2. GET CUSTOMER DETAIL
# ========================================
@router.get("/detail/{customer_id}", response_model=CustomerDetailResponse)
async def get_customer_detail(
    customer_id: UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """
    Get detailed customer profile including:
    - Order stats
    - Favorite items
    - Delivery addresses
    - Segment classification
    """
    result = await db.execute(
        select(Customer).where(Customer.id == customer_id)
    )
    customer = result.scalar_one_or_none()
    
    if not customer:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Customer not found"
        )
    
    return customer


# ========================================
# 3. SEARCH CUSTOMER BY PHONE (for POS)
# ========================================
@router.get("/search", response_model=CustomerSearchResponse)
async def search_customer_by_phone(
    restaurant_id: UUID = Query(..., description="Restaurant ID"),
    phone: str = Query(..., description="Customer phone number"),
    db: AsyncSession = Depends(get_db)
):
    """
    Quick customer lookup by phone for POS checkout.
    No authentication required (staff use this during order creation).
    
    **Returns:**
    - If found: Full customer details
    - If not found: `found: false` (not an error)
    """
    # Normalize phone number
    try:
        normalized_phone = normalize_phone(phone)
    except ValueError as e:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(e)
        )
    
    # Search customer
    result = await db.execute(
        select(Customer).where(
            and_(
                Customer.restaurant_id == restaurant_id,
                Customer.phone == normalized_phone
            )
        )
    )
    customer = result.scalar_one_or_none()
    
    if customer:
        return CustomerSearchResponse(
            found=True,
            customer=customer,
            message=f"Customer found: {customer.name or 'Unnamed'}"
        )
    else:
        return CustomerSearchResponse(
            found=False,
            customer=None,
            message="Customer not found. Will be created when order is placed."
        )


# ========================================
# 4. GET CUSTOMER DASHBOARD
# ========================================
@router.get("/dashboard/{restaurant_id}", response_model=CustomerDashboard)
async def get_customer_dashboard(
    restaurant_id: UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """
    Get customer analytics dashboard.
    
    **Metrics:**
    - Total customers
    - Segment breakdown (new, vip, regular, at-risk, casual)
    - Total revenue
    - Average customer value
    """
    # Get all customers for restaurant
    result = await db.execute(
        select(Customer).where(Customer.restaurant_id == restaurant_id)
    )
    customers = result.scalars().all()
    
    # Calculate stats
    total_customers = len(customers)
    
    if total_customers == 0:
        return CustomerDashboard(
            total_customers=0,
            new_customers=0,
            vip_customers=0,
            regular_customers=0,
            at_risk_customers=0,
            casual_customers=0,
            total_revenue=0,
            average_customer_value=0
        )
    
    # Segment counts
    new_customers = len([c for c in customers if c.is_new])
    vip_customers = len([c for c in customers if c.is_vip])
    regular_customers = len([c for c in customers if c.is_regular and not c.is_vip])
    at_risk_customers = len([c for c in customers if c.is_at_risk])
    casual_customers = total_customers - new_customers - vip_customers - regular_customers - at_risk_customers
    
    # Financial stats
    total_revenue = sum(float(c.total_spent or 0) for c in customers)
    average_customer_value = total_revenue / total_customers if total_customers > 0 else 0
    
    return CustomerDashboard(
        total_customers=total_customers,
        new_customers=new_customers,
        vip_customers=vip_customers,
        regular_customers=regular_customers,
        at_risk_customers=at_risk_customers,
        casual_customers=casual_customers,
        total_revenue=total_revenue,
        average_customer_value=average_customer_value
    )


# ========================================
# 5. SYNC CUSTOMER FROM ORDER (Internal)
# ========================================
async def sync_customer_from_order(
    data: CustomerSync,
    db: AsyncSession
) -> CustomerSyncResponse:
    """
    Create or update customer record from order data.
    Called automatically when orders are created.
    
    Args:
        data: Customer sync data from order
        db: Async database session
        
    Returns:
        CustomerSyncResponse with success status and customer_id
    """
    
    try:
        # Check if customer already exists for this restaurant
        result = await db.execute(
            select(Customer).where(
                Customer.restaurant_id == data.restaurant_id,
                Customer.phone == data.phone
            )
        )
        customer = result.scalar_one_or_none()
        
        if customer:
            # ========================================
            # UPDATE EXISTING CUSTOMER
            # ========================================
            
            # Update basic info if provided
            if data.name and not customer.name:
                customer.name = data.name
            
            if data.email and not customer.email:
                customer.email = data.email
            
            # Increment order count
            customer.total_orders += 1
            
            # Update financial stats
            customer.total_spent = float(customer.total_spent or 0) + float(data.order_amount)
            customer.average_order_value = float(customer.total_spent) / customer.total_orders
            
            # Update order dates
            customer.last_order_date = datetime.utcnow()
            if not customer.first_order_date:
                customer.first_order_date = datetime.utcnow()
            
            # Update delivery addresses if new one provided
            if data.delivery_address and data.order_type == "delivery":
                addresses = customer.delivery_addresses or []
                
                # Check if address already exists
                address_exists = any(
                    addr.get('address') == data.delivery_address 
                    for addr in addresses
                )
                
                if not address_exists:
                    addresses.append({
                        'address': data.delivery_address,
                        'added_at': datetime.utcnow().isoformat()
                    })
                    customer.delivery_addresses = addresses
            
            # Commit changes
            await db.commit()
            await db.refresh(customer)
            
            print(f"✅ Customer synced: Updated customer: {customer.phone}")
            
            return CustomerSyncResponse(
                success=True,
                customer_id=customer.id,
                message=f"Updated customer: {customer.phone}",
                is_new_customer=False  # ← CRITICAL FIX
            )
        
        else:
            # ========================================
            # CREATE NEW CUSTOMER
            # ========================================
            
            new_customer = Customer(
                restaurant_id=data.restaurant_id,
                phone=data.phone,
                name=data.name,
                email=data.email,
                total_orders=1,
                total_spent=data.order_amount,
                average_order_value=data.order_amount,
                first_order_date=datetime.utcnow(),
                last_order_date=datetime.utcnow(),
                delivery_addresses=[{
                    'address': data.delivery_address,
                    'added_at': datetime.utcnow().isoformat()
                }] if data.delivery_address and data.order_type == "delivery" else [],
                favorite_items=[]
            )
            
            db.add(new_customer)
            await db.commit()
            await db.refresh(new_customer)
            
            print(f"✅ Customer synced: Created customer: {new_customer.phone}")
            
            return CustomerSyncResponse(
                success=True,
                customer_id=new_customer.id,
                message=f"Created customer: {new_customer.phone}",
                is_new_customer=True  # ← CRITICAL FIX
            )
    
    except Exception as e:
        # Rollback on any error
        await db.rollback()
        print(f"❌ Customer sync error: {str(e)}")
        import traceback
        traceback.print_exc()
        
        return CustomerSyncResponse(
            success=False,
            customer_id=None,
            message=f"Error syncing customer: {str(e)}",
            is_new_customer=False  # ← CRITICAL FIX
        )