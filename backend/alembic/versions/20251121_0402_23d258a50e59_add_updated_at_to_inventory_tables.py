"""add updated_at to inventory tables

Revision ID: 23d258a50e59
Revises: 186d12381d79
Create Date: 2024-11-21 14:30:00.000000

"""
from alembic import op
import sqlalchemy as sa

# revision identifiers, used by Alembic.
revision = '23d258a50e59'  # ← Change this from '003_add_updated_at'
down_revision = '186d12381d79'
branch_labels = None
depends_on = None


def upgrade() -> None:
    """Add updated_at column only to tables that exist and don't have it"""
    
    from sqlalchemy import inspect
    
    conn = op.get_bind()
    inspector = inspect(conn)
    existing_tables = inspector.get_table_names()
    
    # List of tables that need updated_at column
    tables_to_update = [
        'modifier_groups',
        'modifiers', 
        'menu_item_modifiers',
        'recipes'
    ]
    
    # Only add column to tables that actually exist
    for table_name in tables_to_update:
        if table_name in existing_tables:
            columns = [col['name'] for col in inspector.get_columns(table_name)]
            if 'updated_at' not in columns:
                print(f"Adding updated_at to {table_name}")
                op.add_column(
                    table_name, 
                    sa.Column('updated_at', sa.TIMESTAMP, server_default=sa.text('NOW()'), nullable=False)
                )
        else:
            print(f"Skipping {table_name} - table does not exist")


def downgrade() -> None:
    """Remove updated_at column only from tables that exist"""
    
    from sqlalchemy import inspect
    
    conn = op.get_bind()
    inspector = inspect(conn)
    existing_tables = inspector.get_table_names()
    
    tables_to_downgrade = [
        'vendors',
        'inventory_items',
        'modifier_groups',
        'modifiers',
        'menu_item_modifiers',
        'recipes'
    ]
    
    for table_name in tables_to_downgrade:
        if table_name in existing_tables:
            columns = [col['name'] for col in inspector.get_columns(table_name)]
            if 'updated_at' in columns:
                print(f"Removing updated_at from {table_name}")
                op.drop_column(table_name, 'updated_at')