"""
Restaurant service.
Business logic for restaurant management.
"""

from typing import List, Optional
from uuid import UUID
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from slugify import slugify

from app.models.restaurant import Restaurant
from app.models.user import User
from app.schemas.restaurant import RestaurantCreate, RestaurantUpdate


async def create_restaurant(
    data: RestaurantCreate,
    db: AsyncSession
) -> Restaurant:
    """
    Create a new restaurant.
    
    Args:
        data: Restaurant data (includes vendor_id as owner)
        db: Database session
    
    Returns:
        Created restaurant
    """
    # Generate slug from name
    slug = slugify(data.name)
    
    # Check if slug already exists
    result = await db.execute(select(Restaurant).where(Restaurant.slug == slug))
    existing = result.scalars().first()
    
    if existing:
        # Add random suffix to make unique
        import random
        slug = f"{slug}-{random.randint(1000, 9999)}"
    
    # Create restaurant
    restaurant = Restaurant(
        owner_id=data.vendor_id,  # Use vendor_id from payload
        name=data.name,
        slug=slug,
        description=data.description,
        phone=data.phone,
        email=data.email,
        address=data.address,
        city=data.city,
        state=data.state,
        pincode=data.pincode,
        latitude=data.latitude,
        longitude=data.longitude,
        cuisine_types=data.cuisine_types,
        gstin=data.gstin,
        fssai_license=data.fssai_license,
        pan=data.pan,
    )
    
    db.add(restaurant)
    await db.commit()
    await db.refresh(restaurant)
    
    return restaurant


async def get_user_restaurants(
    owner: User,
    db: AsyncSession
) -> List[Restaurant]:
    """
    Get all restaurants owned by user.
    
    Args:
        owner: Restaurant owner
        db: Database session
    
    Returns:
        List of restaurants
    """
    result = await db.execute(
        select(Restaurant).where(Restaurant.owner_id == owner.id)
    )
    return result.scalars().all()


async def get_restaurant_by_id(
    restaurant_id: UUID,
    db: AsyncSession
) -> Optional[Restaurant]:
    """
    Get restaurant by ID.
    
    Args:
        restaurant_id: Restaurant UUID
        db: Database session
    
    Returns:
        Restaurant or None
    """
    result = await db.execute(
        select(Restaurant).where(Restaurant.id == restaurant_id)
    )
    return result.scalars().first()


async def update_restaurant(
    restaurant_id: UUID,
    data: RestaurantUpdate,
    owner: User,
    db: AsyncSession
) -> Optional[Restaurant]:
    """
    Update restaurant.
    
    Args:
        restaurant_id: Restaurant UUID
        data: Update data
        owner: Restaurant owner (to verify ownership)
        db: Database session
    
    Returns:
        Updated restaurant or None
    """
    # Get restaurant
    restaurant = await get_restaurant_by_id(restaurant_id, db)
    
    if not restaurant:
        return None
    
    # Check ownership
    if restaurant.owner_id != owner.id:
        return None
    
    # Update fields
    update_data = data.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        setattr(restaurant, field, value)
    
    await db.commit()
    await db.refresh(restaurant)
    
    return restaurant


async def delete_restaurant(
    restaurant_id: UUID,
    owner: User,
    db: AsyncSession
) -> bool:
    """
    Delete restaurant.
    
    Args:
        restaurant_id: Restaurant UUID
        owner: Restaurant owner (to verify ownership)
        db: Database session
    
    Returns:
        True if deleted, False if not found or not owner
    """
    # Get restaurant
    restaurant = await get_restaurant_by_id(restaurant_id, db)
    
    if not restaurant:
        return False
    
    # Check ownership
    if restaurant.owner_id != owner.id:
        return False
    
    await db.delete(restaurant)
    await db.commit()
    
    return True