"""
Address API Router
CRUD endpoints for user delivery addresses
Uses AsyncSession for async database operations
"""

from typing import List, Optional
from uuid import UUID
from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, update, func

from app.db.session import get_db
from app.api.v1.endpoints.user import get_current_user
from app.models.user import User
from app.models.address import UserAddress
from app.schemas.address import (
    AddressCreateRequest,
    AddressUpdateRequest,
    AddressResponse,
    AddressListResponse,
    AddressDeleteResponse,
    SetDefaultAddressResponse,
)

router = APIRouter(tags=["Addresses"])


# ============================================
# HELPER FUNCTIONS
# ============================================

async def get_address_or_404(
    db: AsyncSession, 
    address_id: UUID, 
    user_id: UUID,
    include_inactive: bool = False
) -> UserAddress:
    """Get address by ID, ensuring it belongs to the user"""
    query = select(UserAddress).where(
        UserAddress.id == address_id,
        UserAddress.user_id == user_id,
    )
    
    if not include_inactive:
        query = query.where(UserAddress.is_active == True)
    
    result = await db.execute(query)
    address = result.scalar_one_or_none()
    
    if not address:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Address not found"
        )
    
    return address


async def clear_default_addresses(
    db: AsyncSession, 
    user_id: UUID, 
    exclude_id: Optional[UUID] = None
) -> Optional[UUID]:
    """Clear all default flags for user's addresses, returns previous default ID"""
    # First find the previous default
    query = select(UserAddress).where(
        UserAddress.user_id == user_id,
        UserAddress.is_default == True,
        UserAddress.is_active == True,
    )
    
    if exclude_id:
        query = query.where(UserAddress.id != exclude_id)
    
    result = await db.execute(query)
    previous_default = result.scalar_one_or_none()
    previous_default_id = previous_default.id if previous_default else None
    
    # Update all default addresses to non-default
    update_query = (
        update(UserAddress)
        .where(
            UserAddress.user_id == user_id,
            UserAddress.is_default == True,
            UserAddress.is_active == True,
        )
        .values(is_default=False)
    )
    
    if exclude_id:
        update_query = update_query.where(UserAddress.id != exclude_id)
    
    await db.execute(update_query)
    
    return previous_default_id


# ============================================
# ENDPOINTS
# ============================================

@router.get("/", response_model=AddressListResponse)
async def get_addresses(
    include_inactive: bool = Query(False, description="Include soft-deleted addresses"),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    Get all addresses for the current user.
    
    Returns list of addresses sorted by: default first, then by created_at desc.
    """
    query = select(UserAddress).where(UserAddress.user_id == current_user.id)
    
    if not include_inactive:
        query = query.where(UserAddress.is_active == True)
    
    # Sort: default first, then most recently created
    query = query.order_by(
        UserAddress.is_default.desc(),
        UserAddress.created_at.desc()
    )
    
    result = await db.execute(query)
    addresses = result.scalars().all()
    
    # Find default address ID
    default_address = next((a for a in addresses if a.is_default), None)
    
    return AddressListResponse(
        addresses=[AddressResponse.from_orm_with_formatted(a) for a in addresses],
        total=len(addresses),
        default_address_id=str(default_address.id) if default_address else None,
    )


@router.get("/default/current", response_model=Optional[AddressResponse])
async def get_default_address(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Get the user's default delivery address, or null if none exists."""
    query = select(UserAddress).where(
        UserAddress.user_id == current_user.id,
        UserAddress.is_default == True,
        UserAddress.is_active == True,
    )
    
    result = await db.execute(query)
    address = result.scalar_one_or_none()
    
    if not address:
        return None
    
    return AddressResponse.from_orm_with_formatted(address)


@router.get("/search/by-pincode", response_model=List[AddressResponse])
async def search_addresses_by_pincode(
    pincode: str = Query(..., min_length=6, max_length=6, description="6-digit pincode"),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Search user's addresses by pincode."""
    query = select(UserAddress).where(
        UserAddress.user_id == current_user.id,
        UserAddress.pincode == pincode,
        UserAddress.is_active == True,
    )
    
    result = await db.execute(query)
    addresses = result.scalars().all()
    
    return [AddressResponse.from_orm_with_formatted(a) for a in addresses]


@router.get("/search/by-city", response_model=List[AddressResponse])
async def search_addresses_by_city(
    city: str = Query(..., min_length=2, description="City name"),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Search user's addresses by city (case-insensitive)."""
    query = select(UserAddress).where(
        UserAddress.user_id == current_user.id,
        UserAddress.city.ilike(f"%{city}%"),
        UserAddress.is_active == True,
    )
    
    result = await db.execute(query)
    addresses = result.scalars().all()
    
    return [AddressResponse.from_orm_with_formatted(a) for a in addresses]


@router.get("/{address_id}", response_model=AddressResponse)
async def get_address(
    address_id: UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Get a specific address by ID."""
    address = await get_address_or_404(db, address_id, current_user.id)
    return AddressResponse.from_orm_with_formatted(address)


@router.post("/", response_model=AddressResponse, status_code=status.HTTP_201_CREATED)
async def create_address(
    request: AddressCreateRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    Create a new delivery address.
    
    - If is_default=True, clears default flag from other addresses
    - First address is automatically set as default
    """
    # Check if user has any existing addresses
    count_query = select(func.count()).select_from(UserAddress).where(
        UserAddress.user_id == current_user.id,
        UserAddress.is_active == True,
    )
    result = await db.execute(count_query)
    existing_count = result.scalar()
    
    # First address is always default
    is_first_address = existing_count == 0
    should_be_default = is_first_address or request.is_default
    
    # Clear existing default if setting new default
    if should_be_default and not is_first_address:
        await clear_default_addresses(db, current_user.id)
    
    # Get the address_type value as string (lowercase)
    addr_type = request.address_type
    if hasattr(addr_type, 'value'):
        addr_type = addr_type.value
    
    # Create address
    address = UserAddress(
        user_id=current_user.id,
        label=request.label,
        address_type=addr_type,  # Pass as lowercase string
        full_name=request.full_name or current_user.name,
        phone=request.phone or current_user.phone,
        address_line1=request.address_line1,
        address_line2=request.address_line2,
        city=request.city,
        state=request.state,
        pincode=request.pincode,
        country=request.country,
        latitude=request.latitude,
        longitude=request.longitude,
        delivery_instructions=request.delivery_instructions,
        is_default=should_be_default,
    )
    
    db.add(address)
    await db.commit()
    await db.refresh(address)
    
    return AddressResponse.from_orm_with_formatted(address)


@router.put("/{address_id}", response_model=AddressResponse)
async def update_address(
    address_id: UUID,
    request: AddressUpdateRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    Update an existing address.
    
    - If is_default=True, clears default flag from other addresses
    - Partial updates supported (only provided fields are updated)
    """
    address = await get_address_or_404(db, address_id, current_user.id)
    
    # Handle default flag change
    if request.is_default is True and not address.is_default:
        await clear_default_addresses(db, current_user.id, exclude_id=address_id)
    
    # Update only provided fields
    update_data = request.model_dump(exclude_unset=True)
    
    for field, value in update_data.items():
        # Convert enum to string value
        if field == 'address_type' and value is not None:
            if hasattr(value, 'value'):
                value = value.value
        setattr(address, field, value)
    
    await db.commit()
    await db.refresh(address)
    
    return AddressResponse.from_orm_with_formatted(address)


@router.delete("/{address_id}", response_model=AddressDeleteResponse)
async def delete_address(
    address_id: UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    Soft delete an address.
    
    - Sets is_active=False instead of hard delete
    - If deleting default address, promotes next address to default
    """
    address = await get_address_or_404(db, address_id, current_user.id)
    
    was_default = address.is_default
    
    # Soft delete
    address.is_active = False
    address.is_default = False
    
    # If was default, promote another address
    if was_default:
        next_query = select(UserAddress).where(
            UserAddress.user_id == current_user.id,
            UserAddress.id != address_id,
            UserAddress.is_active == True,
        ).order_by(UserAddress.created_at.desc()).limit(1)
        
        result = await db.execute(next_query)
        next_address = result.scalar_one_or_none()
        
        if next_address:
            next_address.is_default = True
    
    await db.commit()
    
    return AddressDeleteResponse(
        message="Address deleted successfully",
        deleted_address_id=str(address_id),
        was_default=was_default,
    )


@router.patch("/{address_id}/set-default", response_model=SetDefaultAddressResponse)
async def set_default_address(
    address_id: UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Set an address as the default delivery address."""
    address = await get_address_or_404(db, address_id, current_user.id)
    
    if address.is_default:
        return SetDefaultAddressResponse(
            message="Address is already the default",
            address_id=str(address_id),
            previous_default_id=None,
        )
    
    # Clear existing defaults
    previous_default_id = await clear_default_addresses(db, current_user.id, exclude_id=address_id)
    
    # Set new default
    address.is_default = True
    await db.commit()
    
    return SetDefaultAddressResponse(
        message="Default address updated successfully",
        address_id=str(address_id),
        previous_default_id=str(previous_default_id) if previous_default_id else None,
    )


@router.post("/{address_id}/restore", response_model=AddressResponse)
async def restore_address(
    address_id: UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Restore a soft-deleted address."""
    address = await get_address_or_404(db, address_id, current_user.id, include_inactive=True)
    
    if address.is_active:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Address is not deleted"
        )
    
    address.is_active = True
    await db.commit()
    await db.refresh(address)
    
    return AddressResponse.from_orm_with_formatted(address)