"""
FastAPI dependencies.
Reusable dependencies for authentication, database, etc.
"""

from typing import Optional
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from app.db.session import get_db
from app.models.user import User
from app.models.restaurant import Restaurant
from app.core.security import verify_token

# HTTP Bearer token scheme
security = HTTPBearer()


async def get_current_user(
    credentials: HTTPAuthorizationCredentials = Depends(security),
    db: AsyncSession = Depends(get_db)
) -> User:
    """
    Get current authenticated user from JWT token.
    Supports both phone-based and id-based tokens.
    """
    token = credentials.credentials
    
    payload = verify_token(token)
    if not payload:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired token",
            headers={"WWW-Authenticate": "Bearer"},
        )
    
    sub: str = payload.get("sub")
    if not sub:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid token payload",
            headers={"WWW-Authenticate": "Bearer"},
        )
    
    # Check if sub is a UUID (user_id) or phone number
    import uuid
    try:
        # Try to parse as UUID
        user_id = uuid.UUID(sub)
        result = await db.execute(select(User).where(User.id == user_id))
    except ValueError:
        # Not a UUID, treat as phone number
        result = await db.execute(select(User).where(User.phone == sub))
    
    user = result.scalars().first()
    
    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="User not found",
            headers={"WWW-Authenticate": "Bearer"},
        )
    
    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="User account is inactive"
        )
    
    return user


async def get_current_restaurant(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
) -> Restaurant:
    """
    Get the restaurant owned by the current authenticated user.
    
    Args:
        current_user: The authenticated user (restaurant owner)
        db: Database session
    
    Returns:
        Restaurant owned by the current user
    
    Raises:
        HTTPException: If user doesn't own a restaurant
    """
    result = await db.execute(
        select(Restaurant).where(Restaurant.owner_id == current_user.id)
    )
    restaurant = result.scalars().first()
    
    if not restaurant:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="No restaurant found for this user"
        )
    
    if not restaurant.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Restaurant is inactive"
        )
    
    return restaurant