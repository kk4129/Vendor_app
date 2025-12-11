"""
Analytics Schemas for Dashboard API.

This file defines the response structure for the analytics dashboard endpoint.
Frontend developers can rely on this exact format.

Created: Phase 1 Dashboard Enhancement
"""

from pydantic import BaseModel, Field
from typing import List
from decimal import Decimal


# ========================================
# SECTION 1: KPI SCHEMAS
# ========================================

class KPIData(BaseModel):
    """
    Today's Key Performance Indicators.
    
    These are the 5 main metrics shown at the top of dashboard.
    """
    
    revenue: Decimal = Field(
        default=Decimal("0.00"),
        description="Total revenue today (₹)",
        json_schema_extra={"example": 45230.00}
    )
    
    orders: int = Field(
        default=0,
        description="Total orders today",
        json_schema_extra={"example": 127}
    )
    
    aov: Decimal = Field(
        default=Decimal("0.00"),
        description="Average Order Value (revenue / orders)",
        json_schema_extra={"example": 356.14}
    )
    
    customers: int = Field(
        default=0,
        description="Unique customers served today",
        json_schema_extra={"example": 89}
    )
    
    new_customers: int = Field(
        default=0,
        description="First-time customers today",
        json_schema_extra={"example": 12}
    )


# ========================================
# SECTION 2: COMPARISON SCHEMAS
# ========================================

class ComparisonData(BaseModel):
    """
    Percentage change compared to previous period.
    
    Used to show ↑12% or ↓5% badges on KPI cards.
    Positive = improvement, Negative = decline.
    """
    
    revenue_change: float = Field(
        default=0.0,
        description="Revenue % change (positive = up, negative = down)",
        json_schema_extra={"example": 12.5}
    )
    
    orders_change: float = Field(
        default=0.0,
        description="Orders % change",
        json_schema_extra={"example": 8.2}
    )
    
    aov_change: float = Field(
        default=0.0,
        description="AOV % change",
        json_schema_extra={"example": 5.1}
    )
    
    customers_change: float = Field(
        default=0.0,
        description="Customers % change",
        json_schema_extra={"example": 15.3}
    )
    
    compare_to: str = Field(
        default="yesterday",
        description="What period we're comparing against",
        json_schema_extra={"example": "yesterday"}
    )


# ========================================
# SECTION 3: SALES TREND SCHEMAS
# ========================================

class HourlySales(BaseModel):
    """
    Single data point for sales trend chart.
    
    One entry per hour from 9 AM to 11 PM.
    """
    
    hour: str = Field(
        ...,
        description="Hour in HH:00 format",
        json_schema_extra={"example": "12:00"}
    )
    
    revenue: Decimal = Field(
        default=Decimal("0.00"),
        description="Revenue for this hour",
        json_schema_extra={"example": 8500.00}
    )
    
    orders: int = Field(
        default=0,
        description="Orders for this hour",
        json_schema_extra={"example": 28}
    )


class SalesTrendData(BaseModel):
    """
    Complete sales trend data for chart.
    """
    
    data: List[HourlySales] = Field(
        default=[],
        description="Hourly breakdown from 9 AM to 11 PM"
    )
    
    peak_hour: str = Field(
        default="12:00",
        description="Hour with highest revenue",
        json_schema_extra={"example": "12:00"}
    )
    
    peak_revenue: Decimal = Field(
        default=Decimal("0.00"),
        description="Revenue at peak hour",
        json_schema_extra={"example": 8500.00}
    )


# ========================================
# SECTION 4: TOP SELLING SCHEMAS
# ========================================

class TopSellingItem(BaseModel):
    """
    Single top-selling item.
    
    Includes percentage for progress bar visualization.
    """
    
    name: str = Field(
        ...,
        description="Menu item name",
        json_schema_extra={"example": "Butter Chicken"}
    )
    
    quantity: int = Field(
        default=0,
        description="Quantity sold today",
        json_schema_extra={"example": 42}
    )
    
    revenue: Decimal = Field(
        default=Decimal("0.00"),
        description="Revenue from this item",
        json_schema_extra={"example": 8400.00}
    )
    
    percentage: float = Field(
        default=0.0,
        description="Percentage of top item (for progress bar width)",
        json_schema_extra={"example": 100.0}
    )


# ========================================
# SECTION 5: MAIN RESPONSE SCHEMA
# ========================================

class DashboardAnalyticsResponse(BaseModel):
    """
    Complete dashboard analytics response.
    
    This is the main response from GET /analytics/dashboard/{restaurant_id}
    Contains all data needed for the dashboard in one API call.
    """
    
    kpis: KPIData = Field(
        default_factory=KPIData,
        description="Today's KPI values"
    )
    
    comparison: ComparisonData = Field(
        default_factory=ComparisonData,
        description="Comparison with previous period"
    )
    
    sales_trend: SalesTrendData = Field(
        default_factory=SalesTrendData,
        description="Hourly sales data for chart"
    )
    
    top_selling: List[TopSellingItem] = Field(
        default=[],
        description="Top 5 selling items today"
    )
    
    class Config:
        """Pydantic configuration."""
        
        # This shows up in Swagger UI as example response
        json_schema_extra = {
            "example": {
                "kpis": {
                    "revenue": 45230.00,
                    "orders": 127,
                    "aov": 356.14,
                    "customers": 89,
                    "new_customers": 12
                },
                "comparison": {
                    "revenue_change": 12.5,
                    "orders_change": 8.2,
                    "aov_change": 5.1,
                    "customers_change": 15.3,
                    "compare_to": "yesterday"
                },
                "sales_trend": {
                    "data": [
                        {"hour": "09:00", "revenue": 2500.00, "orders": 8},
                        {"hour": "10:00", "revenue": 3200.00, "orders": 12},
                        {"hour": "12:00", "revenue": 8500.00, "orders": 28}
                    ],
                    "peak_hour": "12:00",
                    "peak_revenue": 8500.00
                },
                "top_selling": [
                    {"name": "Butter Chicken", "quantity": 42, "revenue": 8400.00, "percentage": 100.0},
                    {"name": "Paneer Tikka", "quantity": 28, "revenue": 5040.00, "percentage": 66.7}
                ]
            }
        }
