"""add updated_at to inventory tables

Revision ID: 003_add_updated_at
Revises: 002_inventory_system
Create Date: 2024-11-21 14:30:00.000000

"""
from alembic import op
import sqlalchemy as sa

# revision identifiers, used by Alembic.
revision = '003_add_updated_at'
down_revision = '186d12381d79'
branch_labels = None
depends_on = None


def upgrade() -> None:
    # Add updated_at column only to tables that don't have it
    # (vendors and inventory_items already have it)
    
    # Check which tables need the column
    from sqlalchemy import inspect
    from alembic import op
    
    conn = op.get_bind()
    inspector = inspect(conn)
    
    # Only add to modifier tables (they don't have it)
    op.add_column('modifier_groups', sa.Column('updated_at', sa.TIMESTAMP, server_default=sa.text('NOW()'), nullable=False))
    op.add_column('modifiers', sa.Column('updated_at', sa.TIMESTAMP, server_default=sa.text('NOW()'), nullable=False))
    op.add_column('menu_item_modifiers', sa.Column('updated_at', sa.TIMESTAMP, server_default=sa.text('NOW()'), nullable=False))
    op.add_column('recipes', sa.Column('updated_at', sa.TIMESTAMP, server_default=sa.text('NOW()'), nullable=False))

def downgrade() -> None:
    op.drop_column('vendors', 'updated_at')
    op.drop_column('inventory_items', 'updated_at')
    op.drop_column('modifier_groups', 'updated_at')
    op.drop_column('modifiers', 'updated_at')
    op.drop_column('menu_item_modifiers', 'updated_at')
    op.drop_column('recipes', 'updated_at')