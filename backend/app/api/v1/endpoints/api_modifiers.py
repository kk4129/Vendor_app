"""
Modifier API Endpoints
FastAPI routes for modifier groups and choices management
"""
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from sqlalchemy.orm import selectinload
from typing import List, Optional
import uuid

from app.db.session import get_db
from app.core.dependencies import get_current_user
from app.models.user import User
from app.models.modifier import ModifierGroup, Modifier, MenuItemModifier
from app.schemas.modifier import (
    ModifierGroupCreate, ModifierGroupUpdate, ModifierGroupResponse,
    ModifierCreate, ModifierUpdate, ModifierResponse,
    ModifierGroupWithModifiers,
    MenuItemModifierLink, MenuItemModifierResponse,
    BulkModifierCreate, BulkModifierGroupCreate, BulkModifierGroupResponse
)

router = APIRouter()


# ============================================
# MODIFIER GROUP ENDPOINTS
# ============================================

@router.post("/groups", response_model=ModifierGroupResponse, status_code=201)
async def create_modifier_group(
    group: ModifierGroupCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Create a new modifier group"""
    new_group = ModifierGroup(**group.model_dump())
    db.add(new_group)
    await db.commit()
    await db.refresh(new_group)
    return new_group


@router.get("/groups/{restaurant_id}", response_model=List[ModifierGroupResponse])
async def get_modifier_groups(
    restaurant_id: uuid.UUID,
    type: Optional[str] = Query(None, pattern="^(forced|optional)$"),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Get all modifier groups for a restaurant"""
    query = select(ModifierGroup).where(ModifierGroup.restaurant_id == restaurant_id)
    
    if type:
        query = query.where(ModifierGroup.type == type)
    
    query = query.order_by(ModifierGroup.display_order)
    
    result = await db.execute(query)
    groups = result.scalars().all()
    return groups


@router.get("/groups/detail/{group_id}", response_model=ModifierGroupWithModifiers)
async def get_modifier_group(
    group_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Get a single modifier group with all its modifiers"""
    result = await db.execute(
        select(ModifierGroup)
        .where(ModifierGroup.id == group_id)
        .options(selectinload(ModifierGroup.modifiers))
    )
    group = result.scalar_one_or_none()
    
    if not group:
        raise HTTPException(status_code=404, detail="Modifier group not found")
    
    return group


@router.put("/groups/{group_id}", response_model=ModifierGroupResponse)
async def update_modifier_group(
    group_id: uuid.UUID,
    group_update: ModifierGroupUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Update a modifier group"""
    result = await db.execute(
        select(ModifierGroup).where(ModifierGroup.id == group_id)
    )
    group = result.scalar_one_or_none()
    
    if not group:
        raise HTTPException(status_code=404, detail="Modifier group not found")
    
    update_data = group_update.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        setattr(group, field, value)
    
    await db.commit()
    await db.refresh(group)
    return group


@router.delete("/groups/{group_id}", status_code=204)
async def delete_modifier_group(
    group_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Delete a modifier group (and all its modifiers)"""
    result = await db.execute(
        select(ModifierGroup).where(ModifierGroup.id == group_id)
    )
    group = result.scalar_one_or_none()
    
    if not group:
        raise HTTPException(status_code=404, detail="Modifier group not found")
    
    await db.delete(group)
    await db.commit()
    return None


# ============================================
# MODIFIER ENDPOINTS
# ============================================

@router.post("/", response_model=ModifierResponse, status_code=201)
async def create_modifier(
    modifier: ModifierCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Create a new modifier/choice"""
    new_modifier = Modifier(**modifier.model_dump())
    db.add(new_modifier)
    await db.commit()
    await db.refresh(new_modifier)
    return new_modifier


@router.get("/group/{group_id}", response_model=List[ModifierResponse])
async def get_modifiers_by_group(
    group_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Get all modifiers for a specific group"""
    result = await db.execute(
        select(Modifier)
        .where(Modifier.modifier_group_id == group_id)
        .order_by(Modifier.display_order)
    )
    modifiers = result.scalars().all()
    return modifiers


@router.put("/{modifier_id}", response_model=ModifierResponse)
async def update_modifier(
    modifier_id: uuid.UUID,
    modifier_update: ModifierUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Update a modifier"""
    result = await db.execute(
        select(Modifier).where(Modifier.id == modifier_id)
    )
    modifier = result.scalar_one_or_none()
    
    if not modifier:
        raise HTTPException(status_code=404, detail="Modifier not found")
    
    update_data = modifier_update.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        setattr(modifier, field, value)
    
    await db.commit()
    await db.refresh(modifier)
    return modifier


@router.delete("/{modifier_id}", status_code=204)
async def delete_modifier(
    modifier_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Delete a modifier"""
    result = await db.execute(
        select(Modifier).where(Modifier.id == modifier_id)
    )
    modifier = result.scalar_one_or_none()
    
    if not modifier:
        raise HTTPException(status_code=404, detail="Modifier not found")
    
    await db.delete(modifier)
    await db.commit()
    return None


# ============================================
# MENU ITEM MODIFIER LINKING
# ============================================

@router.post("/link", response_model=MenuItemModifierResponse, status_code=201)
async def link_modifier_to_menu_item(
    link: MenuItemModifierLink,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Link a modifier group to a menu item"""
    # Check if link already exists
    result = await db.execute(
        select(MenuItemModifier).where(
            MenuItemModifier.menu_item_id == link.menu_item_id,
            MenuItemModifier.modifier_group_id == link.modifier_group_id
        )
    )
    existing = result.scalar_one_or_none()
    
    if existing:
        raise HTTPException(status_code=400, detail="Modifier group already linked to this menu item")
    
    new_link = MenuItemModifier(**link.model_dump())
    db.add(new_link)
    await db.commit()
    await db.refresh(new_link)
    return new_link


@router.get("/menu-item/{menu_item_id}", response_model=List[ModifierGroupWithModifiers])
async def get_modifiers_for_menu_item(
    menu_item_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Get all modifier groups linked to a menu item"""
    result = await db.execute(
        select(ModifierGroup)
        .join(MenuItemModifier)
        .where(MenuItemModifier.menu_item_id == menu_item_id)
        .options(selectinload(ModifierGroup.modifiers))
        .order_by(ModifierGroup.display_order)
    )
    groups = result.scalars().all()
    return groups


@router.delete("/unlink/{link_id}", status_code=204)
async def unlink_modifier_from_menu_item(
    link_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Unlink a modifier group from a menu item"""
    result = await db.execute(
        select(MenuItemModifier).where(MenuItemModifier.id == link_id)
    )
    link = result.scalar_one_or_none()
    
    if not link:
        raise HTTPException(status_code=404, detail="Link not found")
    
    await db.delete(link)
    await db.commit()
    return None


@router.delete("/unlink-by-ids", status_code=204)
async def unlink_modifier_by_ids(
    menu_item_id: uuid.UUID,
    modifier_group_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Unlink a modifier group from a menu item by IDs"""
    result = await db.execute(
        select(MenuItemModifier).where(
            MenuItemModifier.menu_item_id == menu_item_id,
            MenuItemModifier.modifier_group_id == modifier_group_id
        )
    )
    link = result.scalar_one_or_none()
    
    if not link:
        raise HTTPException(status_code=404, detail="Link not found")
    
    await db.delete(link)
    await db.commit()
    return None


# ============================================
# BULK OPERATIONS
# ============================================

@router.post("/bulk/modifiers", response_model=List[ModifierResponse], status_code=201)
async def bulk_create_modifiers(
    bulk: BulkModifierCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Create multiple modifiers for a group at once"""
    # Verify group exists
    result = await db.execute(
        select(ModifierGroup).where(ModifierGroup.id == bulk.modifier_group_id)
    )
    group = result.scalar_one_or_none()
    
    if not group:
        raise HTTPException(status_code=404, detail="Modifier group not found")
    
    # Create all modifiers
    new_modifiers = []
    for idx, modifier_data in enumerate(bulk.modifiers):
        modifier = Modifier(
            modifier_group_id=bulk.modifier_group_id,
            name=modifier_data.name,
            price=modifier_data.price,
            display_order=modifier_data.display_order if modifier_data.display_order else idx,
            is_available=modifier_data.is_available
        )
        db.add(modifier)
        new_modifiers.append(modifier)
    
    await db.commit()
    
    # Refresh all
    for modifier in new_modifiers:
        await db.refresh(modifier)
    
    return new_modifiers


@router.post("/bulk/group-with-modifiers", response_model=BulkModifierGroupResponse, status_code=201)
async def create_group_with_modifiers(
    bulk: BulkModifierGroupCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Create a modifier group with all its modifiers in one request"""
    # Create group
    new_group = ModifierGroup(
        restaurant_id=bulk.restaurant_id,
        name=bulk.name,
        type=bulk.type,
        min_selections=bulk.min_selections,
        max_selections=bulk.max_selections,
        display_order=bulk.display_order
    )
    db.add(new_group)
    await db.flush()  # Get the group ID
    
    # Create modifiers
    new_modifiers = []
    for idx, modifier_data in enumerate(bulk.modifiers):
        modifier = Modifier(
            modifier_group_id=new_group.id,
            name=modifier_data.name,
            price=modifier_data.price,
            display_order=modifier_data.display_order if modifier_data.display_order else idx,
            is_available=modifier_data.is_available
        )
        db.add(modifier)
        new_modifiers.append(modifier)
    
    await db.commit()
    
    # Refresh all
    await db.refresh(new_group)
    for modifier in new_modifiers:
        await db.refresh(modifier)
    
    return BulkModifierGroupResponse(
        modifier_group=new_group,
        modifiers=new_modifiers
    )


# ============================================
# UTILITY ENDPOINTS
# ============================================

@router.put("/groups/{group_id}/reorder", response_model=ModifierGroupResponse)
async def reorder_modifier_group(
    group_id: uuid.UUID,
    new_order: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Change display order of a modifier group"""
    result = await db.execute(
        select(ModifierGroup).where(ModifierGroup.id == group_id)
    )
    group = result.scalar_one_or_none()
    
    if not group:
        raise HTTPException(status_code=404, detail="Modifier group not found")
    
    group.display_order = new_order
    await db.commit()
    await db.refresh(group)
    return group


@router.put("/{modifier_id}/reorder", response_model=ModifierResponse)
async def reorder_modifier(
    modifier_id: uuid.UUID,
    new_order: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Change display order of a modifier"""
    result = await db.execute(
        select(Modifier).where(Modifier.id == modifier_id)
    )
    modifier = result.scalar_one_or_none()
    
    if not modifier:
        raise HTTPException(status_code=404, detail="Modifier not found")
    
    modifier.display_order = new_order
    await db.commit()
    await db.refresh(modifier)
    return modifier


@router.put("/{modifier_id}/toggle-availability", response_model=ModifierResponse)
async def toggle_modifier_availability(
    modifier_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Toggle modifier availability (available/unavailable)"""
    result = await db.execute(
        select(Modifier).where(Modifier.id == modifier_id)
    )
    modifier = result.scalar_one_or_none()
    
    if not modifier:
        raise HTTPException(status_code=404, detail="Modifier not found")
    
    modifier.is_available = not modifier.is_available
    await db.commit()
    await db.refresh(modifier)
    return modifier