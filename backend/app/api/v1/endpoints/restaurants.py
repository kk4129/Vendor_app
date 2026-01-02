"""
Restaurant endpoints.
CRUD operations for restaurants.
"""

from typing import List, Optional
from uuid import UUID
from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func, or_, and_

from app.db.session import get_db
from app.core.dependencies import get_current_user
from app.models.user import User
from app.models.restaurant import Restaurant
from app.schemas.restaurant import (
    RestaurantCreate,
    RestaurantUpdate,
    RestaurantResponse,
    RestaurantListResponse,
    RestaurantFilters,
)
from app.services.restaurant_service import (
    create_restaurant,
    get_user_restaurants,
    get_restaurant_by_id,
    update_restaurant,
    delete_restaurant,
)


router = APIRouter()


# ============================================
# PUBLIC ENDPOINTS
# ============================================

@router.get("/", response_model=RestaurantListResponse)
async def get_all_restaurants(
    db: AsyncSession = Depends(get_db),
    # Pagination
    limit: int = Query(default=20, ge=1, le=100, description="Number of restaurants to return"),
    offset: int = Query(default=0, ge=0, description="Number of restaurants to skip"),
    # Filters
    city: Optional[str] = Query(default=None, description="Filter by city (case-insensitive)"),
    state: Optional[str] = Query(default=None, description="Filter by state"),
    cuisine: Optional[str] = Query(default=None, description="Filter by cuisine type"),
    search: Optional[str] = Query(default=None, min_length=1, max_length=100, description="Search by name or description"),
    # Sorting
    sort_by: str = Query(default="created_at", regex="^(name|created_at|city)$", description="Sort field"),
    sort_order: str = Query(default="desc", regex="^(asc|desc)$", description="Sort order"),
    # Active filter
    active_only: bool = Query(default=True, description="Only return active restaurants"),
):
    """
    Get all restaurants with filtering, search, and pagination.
    
    **Public endpoint** - no authentication required.
    
    **Filters:**
    - `city`: Filter by city name (case-insensitive partial match)
    - `state`: Filter by state
    - `cuisine`: Filter by cuisine type (matches any in cuisine_types array)
    - `search`: Search in restaurant name and description
    - `active_only`: Only return active restaurants (default: true)
    
    **Pagination:**
    - `limit`: Number of results (1-100, default: 20)
    - `offset`: Skip N results (default: 0)
    
    **Sorting:**
    - `sort_by`: Field to sort by (name, created_at, city)
    - `sort_order`: asc or desc (default: desc)
    
    **Response includes:**
    - `restaurants`: List of restaurant objects
    - `total`: Total count matching filters
    - `limit`: Current limit
    - `offset`: Current offset
    - `has_more`: Whether more results exist
    """
    # Build base query
    query = select(Restaurant)
    count_query = select(func.count(Restaurant.id))
    
    # Apply filters
    conditions = []
    
    # Active filter
    if active_only:
        conditions.append(Restaurant.is_active == True)
    
    # City filter (case-insensitive partial match)
    if city:
        conditions.append(func.lower(Restaurant.city).contains(city.lower()))
    
    # State filter
    if state:
        conditions.append(func.lower(Restaurant.state) == state.lower())
    
    # Cuisine filter (check if cuisine exists in cuisine_types array)
    if cuisine:
        # PostgreSQL array contains operator
        conditions.append(Restaurant.cuisine_types.contains([cuisine]))
    
    # Search filter (name or description)
    if search:
        search_term = f"%{search.lower()}%"
        conditions.append(
            or_(
                func.lower(Restaurant.name).like(search_term),
                func.lower(Restaurant.description).like(search_term)
            )
        )
    
    # Apply all conditions
    if conditions:
        query = query.where(and_(*conditions))
        count_query = count_query.where(and_(*conditions))
    
    # Get total count
    count_result = await db.execute(count_query)
    total = count_result.scalar() or 0
    
    # Apply sorting
    sort_column = getattr(Restaurant, sort_by, Restaurant.created_at)
    if sort_order == "desc":
        query = query.order_by(sort_column.desc())
    else:
        query = query.order_by(sort_column.asc())
    
    # Apply pagination
    query = query.offset(offset).limit(limit)
    
    # Execute query
    result = await db.execute(query)
    restaurants = result.scalars().all()
    
    return RestaurantListResponse(
        restaurants=[RestaurantResponse.model_validate(r) for r in restaurants],
        total=total,
        limit=limit,
        offset=offset,
        has_more=(offset + limit) < total
    )


@router.get("/count")
async def get_restaurants_count(
    db: AsyncSession = Depends(get_db),
    city: Optional[str] = Query(default=None, description="Filter by city"),
    state: Optional[str] = Query(default=None, description="Filter by state"),
    cuisine: Optional[str] = Query(default=None, description="Filter by cuisine type"),
    active_only: bool = Query(default=True, description="Only count active restaurants"),
):
    """
    Get count of restaurants matching filters.
    
    **Public endpoint** - no authentication required.
    
    Useful for showing total results before fetching paginated data.
    """
    query = select(func.count(Restaurant.id))
    
    conditions = []
    
    if active_only:
        conditions.append(Restaurant.is_active == True)
    
    if city:
        conditions.append(func.lower(Restaurant.city).contains(city.lower()))
    
    if state:
        conditions.append(func.lower(Restaurant.state) == state.lower())
    
    if cuisine:
        conditions.append(Restaurant.cuisine_types.contains([cuisine]))
    
    if conditions:
        query = query.where(and_(*conditions))
    
    result = await db.execute(query)
    total = result.scalar() or 0
    
    return {"total": total}


@router.get("/cities")
async def get_available_cities(
    db: AsyncSession = Depends(get_db),
    state: Optional[str] = Query(default=None, description="Filter cities by state"),
):
    """
    Get list of cities that have active restaurants.
    
    **Public endpoint** - no authentication required.
    
    Useful for populating city filter dropdowns.
    """
    query = select(Restaurant.city, func.count(Restaurant.id).label("count")).where(
        Restaurant.is_active == True
    )
    
    if state:
        query = query.where(func.lower(Restaurant.state) == state.lower())
    
    query = query.group_by(Restaurant.city).order_by(func.count(Restaurant.id).desc())
    
    result = await db.execute(query)
    cities = result.all()
    
    return {
        "cities": [{"name": city, "count": count} for city, count in cities]
    }


@router.get("/cuisines")
async def get_available_cuisines(
    db: AsyncSession = Depends(get_db),
    city: Optional[str] = Query(default=None, description="Filter cuisines by city"),
):
    """
    Get list of cuisine types available.
    
    **Public endpoint** - no authentication required.
    
    Useful for populating cuisine filter dropdowns.
    """
    query = select(Restaurant.cuisine_types).where(
        Restaurant.is_active == True,
        Restaurant.cuisine_types.isnot(None)
    )
    
    if city:
        query = query.where(func.lower(Restaurant.city).contains(city.lower()))
    
    result = await db.execute(query)
    rows = result.scalars().all()
    
    # Flatten and count cuisines
    cuisine_counts: dict = {}
    for cuisine_list in rows:
        if cuisine_list:
            for cuisine in cuisine_list:
                cuisine_counts[cuisine] = cuisine_counts.get(cuisine, 0) + 1
    
    # Sort by count descending
    sorted_cuisines = sorted(cuisine_counts.items(), key=lambda x: x[1], reverse=True)
    
    return {
        "cuisines": [{"name": name, "count": count} for name, count in sorted_cuisines]
    }


@router.get("/nearby")
async def get_nearby_restaurants(
    db: AsyncSession = Depends(get_db),
    latitude: float = Query(..., description="User's latitude"),
    longitude: float = Query(..., description="User's longitude"),
    radius_km: float = Query(default=10, ge=1, le=50, description="Search radius in kilometers"),
    limit: int = Query(default=20, ge=1, le=100, description="Number of restaurants to return"),
    cuisine: Optional[str] = Query(default=None, description="Filter by cuisine type"),
):
    """
    Get restaurants near a location.
    
    **Public endpoint** - no authentication required.
    
    Uses Haversine formula to calculate distance.
    Only returns restaurants with valid coordinates.
    
    **Note:** For production, consider using PostGIS for better performance.
    """
    # Haversine formula in SQL (approximate, good enough for small distances)
    # This calculates distance in kilometers
    haversine = func.acos(
        func.cos(func.radians(latitude)) *
        func.cos(func.radians(func.cast(Restaurant.latitude, Float))) *
        func.cos(func.radians(func.cast(Restaurant.longitude, Float)) - func.radians(longitude)) +
        func.sin(func.radians(latitude)) *
        func.sin(func.radians(func.cast(Restaurant.latitude, Float)))
    ) * 6371  # Earth's radius in km
    
    query = select(
        Restaurant,
        haversine.label("distance")
    ).where(
        Restaurant.is_active == True,
        Restaurant.latitude.isnot(None),
        Restaurant.longitude.isnot(None)
    )
    
    if cuisine:
        query = query.where(Restaurant.cuisine_types.contains([cuisine]))
    
    # Filter by radius and order by distance
    query = query.having(haversine <= radius_km).order_by(haversine).limit(limit)
    
    result = await db.execute(query)
    rows = result.all()
    
    return {
        "restaurants": [
            {
                **RestaurantResponse.model_validate(row.Restaurant).model_dump(),
                "distance_km": round(row.distance, 2)
            }
            for row in rows
        ],
        "center": {"latitude": latitude, "longitude": longitude},
        "radius_km": radius_km
    }

@router.get("/me", response_model=List[RestaurantResponse])
async def get_my_restaurants(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """
    Get all restaurants owned by current user.
    
    **Requires authentication.**
    
    Returns list of your restaurants.
    """
    restaurants = await get_user_restaurants(current_user, db)
    return restaurants


@router.get("/{restaurant_id}", response_model=RestaurantResponse)
async def get_restaurant(
    restaurant_id: UUID,
    db: AsyncSession = Depends(get_db)
):
    """
    Get restaurant by ID.
    
    **Public endpoint** - no authentication required.
    
    - **restaurant_id**: Restaurant UUID
    """
    restaurant = await get_restaurant_by_id(restaurant_id, db)
    
    if not restaurant:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Restaurant not found"
        )
    
    return restaurant


@router.get("/slug/{slug}", response_model=RestaurantResponse)
async def get_restaurant_by_slug(
    slug: str,
    db: AsyncSession = Depends(get_db)
):
    """
    Get restaurant by slug.
    
    **Public endpoint** - no authentication required.
    
    - **slug**: Restaurant URL slug (e.g., "tandoori-nights-vijayawada")
    """
    query = select(Restaurant).where(Restaurant.slug == slug)
    result = await db.execute(query)
    restaurant = result.scalar_one_or_none()
    
    if not restaurant:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Restaurant not found"
        )
    
    return restaurant


# ============================================
# AUTHENTICATED ENDPOINTS
# ============================================

@router.post("/", response_model=RestaurantResponse, status_code=status.HTTP_201_CREATED)
async def create_new_restaurant(
    data: RestaurantCreate,
    db: AsyncSession = Depends(get_db)
):
    """
    Create a new restaurant.
    
    **Public endpoint** - no authentication required.
    
    - **name**: Restaurant name (required)
    - **address**: Full address (required)
    - **city**: City (required)
    - **state**: State (required)
    - **pincode**: Pincode (required)
    - **phone**: Restaurant contact number (required)
    - Other fields are optional
    """
    restaurant = await create_restaurant(data, db)
    return restaurant


@router.put("/{restaurant_id}", response_model=RestaurantResponse)
async def update_restaurant_endpoint(
    restaurant_id: UUID,
    data: RestaurantUpdate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """
    Update restaurant.
    
    **Requires authentication** and ownership.
    
    - **restaurant_id**: Restaurant UUID
    - Only the owner can update their restaurant
    """
    restaurant = await update_restaurant(restaurant_id, data, current_user, db)
    
    if not restaurant:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Restaurant not found or you don't have permission"
        )
    
    return restaurant


@router.delete("/{restaurant_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_restaurant_endpoint(
    restaurant_id: UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """
    Delete restaurant.
    
    **Requires authentication** and ownership.
    
    - **restaurant_id**: Restaurant UUID
    - Only the owner can delete their restaurant
    """
    success = await delete_restaurant(restaurant_id, current_user, db)
    
    if not success:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Restaurant not found or you don't have permission"
        )
    
    return None


@router.patch("/{restaurant_id}/toggle-active", response_model=RestaurantResponse)
async def toggle_restaurant_active(
    restaurant_id: UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """
    Toggle restaurant active status.
    
    **Requires authentication** and ownership.
    
    Quickly activate or deactivate a restaurant.
    """
    # Get restaurant
    query = select(Restaurant).where(
        Restaurant.id == restaurant_id,
        Restaurant.owner_id == current_user.id
    )
    result = await db.execute(query)
    restaurant = result.scalar_one_or_none()
    
    if not restaurant:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Restaurant not found or you don't have permission"
        )
    
    # Toggle status
    restaurant.is_active = not restaurant.is_active
    await db.commit()
    await db.refresh(restaurant)
    
    return restaurant