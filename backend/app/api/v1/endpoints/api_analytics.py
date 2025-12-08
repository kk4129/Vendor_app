"""
Analytics API Endpoints for Dashboard.

Provides aggregated analytics data for the admin dashboard:
- KPI metrics (revenue, orders, AOV, customers)
- Comparison with previous period
- Hourly sales trend for chart
- Top selling items

Created: Phase 1 Dashboard Enhancement
"""

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func, and_, cast, Date, extract
from typing import List
from uuid import UUID
from datetime import datetime, date, timedelta
from decimal import Decimal

# Internal imports - adjust paths if your structure differs
from app.db.session import get_db
from app.core.dependencies import get_current_user
from app.models.user import User
from app.models.order import Order, OrderItem
from app.models.customer import Customer
from app.schemas.analytics import (
    DashboardAnalyticsResponse,
    KPIData,
    ComparisonData,
    SalesTrendData,
    HourlySales,
    TopSellingItem
)


# ========================================
# ROUTER SETUP
# ========================================

router = APIRouter()

# ========================================
# HELPER FUNCTIONS
# ========================================

def get_comparison_date(today: date) -> tuple[date, str]:
    """
    Determine which date to compare against.
    
    Logic:
    - Monday → Compare to last Monday (not Sunday)
    - Sunday → Compare to last Sunday (not Saturday)
    - Other days → Compare to yesterday
    
    Returns:
        tuple: (comparison_date, description)
    
    Example:
        If today is Thursday → returns (Wednesday, "yesterday")
        If today is Monday → returns (last Monday, "last week")
    """
    weekday = today.weekday()  # Monday=0, Sunday=6
    
    if weekday == 0:  # Monday
        compare_date = today - timedelta(days=7)
        compare_label = "last week"
    elif weekday == 6:  # Sunday
        compare_date = today - timedelta(days=7)
        compare_label = "last week"
    else:
        compare_date = today - timedelta(days=1)
        compare_label = "yesterday"
    
    return compare_date, compare_label


def calculate_percentage_change(current: Decimal, previous: Decimal) -> float:
    """
    Calculate percentage change between two values.
    
    Formula: ((current - previous) / previous) * 100
    
    Args:
        current: Today's value
        previous: Yesterday's value
    
    Returns:
        Percentage change rounded to 1 decimal
        
    Examples:
        calculate_percentage_change(112, 100) → 12.0
        calculate_percentage_change(90, 100) → -10.0
        calculate_percentage_change(100, 0) → 100.0 (avoid division by zero)
    """
    if previous == 0:
        return 100.0 if current > 0 else 0.0
    
    change = ((current - previous) / previous) * 100
    return round(float(change), 1)


# ========================================
# MAIN DASHBOARD ENDPOINT
# ========================================

@router.get(
    "/dashboard/{restaurant_id}",
    response_model=DashboardAnalyticsResponse,
    summary="Get Dashboard Analytics",
    description="""
    Get complete dashboard analytics in one API call.
    
    **Returns:**
    - Today's KPIs (revenue, orders, AOV, customers, new customers)
    - Comparison percentages vs yesterday
    - Hourly sales trend for chart
    - Top 5 selling items
    
    **Comparison Logic:**
    - Weekdays: Compare to yesterday
    - Monday/Sunday: Compare to same day last week
    """
)
async def get_dashboard_analytics(
    restaurant_id: UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
) -> DashboardAnalyticsResponse:
    """Get all dashboard analytics data."""
    
    today = date.today()
    compare_date, compare_label = get_comparison_date(today)
    
    # ========================================
    # QUERY 1: Today's Orders Summary
    # ========================================
    today_summary_query = select(
        func.count(Order.id).label("order_count"),
        func.coalesce(func.sum(Order.total_amount), 0).label("revenue"),
        func.count(func.distinct(Order.customer_record_id)).label("customer_count")
    ).where(
        and_(
            Order.restaurant_id == restaurant_id,
            cast(Order.created_at, Date) == today,
            Order.status.notin_(["cancelled"])  # Exclude cancelled orders
        )
    )
    
    today_result = await db.execute(today_summary_query)
    today_data = today_result.first()
    
    # Extract today's values
    today_orders = today_data.order_count or 0
    today_revenue = Decimal(str(today_data.revenue or 0))
    today_customers = today_data.customer_count or 0
    today_aov = (today_revenue / today_orders) if today_orders > 0 else Decimal("0.00")
    
    # ========================================
    # QUERY 2: New Customers Today
    # ========================================
    new_customers_query = select(
        func.count(Customer.id)
    ).where(
        and_(
            Customer.restaurant_id == restaurant_id,
            cast(Customer.created_at, Date) == today
        )
    )
    
    new_customers_result = await db.execute(new_customers_query)
    new_customers = new_customers_result.scalar() or 0
    
    # ========================================
    # QUERY 3: Previous Period Summary
    # ========================================
    prev_summary_query = select(
        func.count(Order.id).label("order_count"),
        func.coalesce(func.sum(Order.total_amount), 0).label("revenue"),
        func.count(func.distinct(Order.customer_record_id)).label("customer_count")
    ).where(
        and_(
            Order.restaurant_id == restaurant_id,
            cast(Order.created_at, Date) == compare_date,
            Order.status.notin_(["cancelled"])
        )
    )
    
    prev_result = await db.execute(prev_summary_query)
    prev_data = prev_result.first()
    
    # Extract previous values
    prev_orders = prev_data.order_count or 0
    prev_revenue = Decimal(str(prev_data.revenue or 0))
    prev_customers = prev_data.customer_count or 0
    prev_aov = (prev_revenue / prev_orders) if prev_orders > 0 else Decimal("0.00")
    
    # ========================================
    # CALCULATE COMPARISON PERCENTAGES
    # ========================================
    comparison = ComparisonData(
        revenue_change=calculate_percentage_change(today_revenue, prev_revenue),
        orders_change=calculate_percentage_change(Decimal(today_orders), Decimal(prev_orders)),
        aov_change=calculate_percentage_change(today_aov, prev_aov),
        customers_change=calculate_percentage_change(Decimal(today_customers), Decimal(prev_customers)),
        compare_to=compare_label
    )
    
    # ========================================
    # QUERY 4: Hourly Sales Trend
    # ========================================
    hourly_query = select(
        extract('hour', Order.created_at).label("hour"),
        func.count(Order.id).label("order_count"),
        func.coalesce(func.sum(Order.total_amount), 0).label("revenue")
    ).where(
        and_(
            Order.restaurant_id == restaurant_id,
            cast(Order.created_at, Date) == today,
            Order.status.notin_(["cancelled"])
        )
    ).group_by(
        extract('hour', Order.created_at)
    ).order_by(
        extract('hour', Order.created_at)
    )
    
    hourly_result = await db.execute(hourly_query)
    hourly_rows = hourly_result.all()
    
    # Convert to dictionary for easy lookup
    hourly_dict = {
        int(row.hour): {
            "revenue": Decimal(str(row.revenue)),
            "orders": row.order_count
        }
        for row in hourly_rows
    }
    
    # Build hourly data for all hours (9 AM to 11 PM)
    hourly_data = []
    peak_hour = "09:00"
    peak_revenue = Decimal("0.00")
    
    for hour in range(9, 24):  # 9 AM to 11 PM
        hour_str = f"{hour:02d}:00"
        hour_info = hourly_dict.get(hour, {"revenue": Decimal("0.00"), "orders": 0})
        
        hourly_data.append(HourlySales(
            hour=hour_str,
            revenue=hour_info["revenue"],
            orders=hour_info["orders"]
        ))
        
        # Track peak hour
        if hour_info["revenue"] > peak_revenue:
            peak_revenue = hour_info["revenue"]
            peak_hour = hour_str
    
    sales_trend = SalesTrendData(
        data=hourly_data,
        peak_hour=peak_hour,
        peak_revenue=peak_revenue
    )
    
    # ========================================
    # QUERY 5: Top Selling Items
    # ========================================
    top_selling_query = select(
        OrderItem.item_name,
        func.sum(OrderItem.quantity).label("qty_sold"),
        func.sum(OrderItem.total_price).label("revenue")
    ).join(
        Order, Order.id == OrderItem.order_id
    ).where(
        and_(
            Order.restaurant_id == restaurant_id,
            cast(Order.created_at, Date) == today,
            Order.status.notin_(["cancelled"])
        )
    ).group_by(
        OrderItem.item_name
    ).order_by(
        func.sum(OrderItem.quantity).desc()
    ).limit(5)
    
    top_result = await db.execute(top_selling_query)
    top_rows = top_result.all()
    
    # Calculate percentages for progress bars
    max_qty = top_rows[0].qty_sold if top_rows else 1
    
    top_selling = [
        TopSellingItem(
            name=row.item_name,
            quantity=int(row.qty_sold),
            revenue=Decimal(str(row.revenue)),
            percentage=round((int(row.qty_sold) / int(max_qty)) * 100, 1)
        )
        for row in top_rows
    ]
    
    # ========================================
    # BUILD FINAL RESPONSE
    # ========================================
    return DashboardAnalyticsResponse(
        kpis=KPIData(
            revenue=round(today_revenue, 2),
            orders=today_orders,
            aov=round(today_aov, 2),
            customers=today_customers,
            new_customers=new_customers
        ),
        comparison=comparison,
        sales_trend=sales_trend,
        top_selling=top_selling
    )
