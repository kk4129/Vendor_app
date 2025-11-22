"""add inventory modifiers vendors tables

Revision ID: 002_inventory_system
Revises: 001_initial
Create Date: 2024-11-21 10:00:00.000000

"""
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

# revision identifiers, used by Alembic.
revision = '002_inventory_system'
down_revision = '186d12381d79'  # Change this to your last migration ID
branch_labels = None
depends_on = None


def upgrade() -> None:
    # 1. CREATE VENDORS TABLE
    op.create_table(
        'vendors',
        sa.Column('id', postgresql.UUID(as_uuid=True), primary_key=True, server_default=sa.text('gen_random_uuid()')),
        sa.Column('restaurant_id', postgresql.UUID(as_uuid=True), sa.ForeignKey('restaurants.id', ondelete='CASCADE'), nullable=False),
        sa.Column('name', sa.String(255), nullable=False),
        sa.Column('contact_person', sa.String(255), nullable=True),
        sa.Column('phone', sa.String(15), nullable=True),
        sa.Column('email', sa.String(255), nullable=True),
        sa.Column('address', sa.Text, nullable=True),
        sa.Column('created_at', sa.TIMESTAMP, server_default=sa.text('NOW()'), nullable=False),
        sa.Column('updated_at', sa.TIMESTAMP, server_default=sa.text('NOW()'), onupdate=sa.text('NOW()'), nullable=False),
    )
    op.create_index('ix_vendors_restaurant_id', 'vendors', ['restaurant_id'])
    
    # 2. CREATE INVENTORY_ITEMS TABLE
    op.create_table(
        'inventory_items',
        sa.Column('id', postgresql.UUID(as_uuid=True), primary_key=True, server_default=sa.text('gen_random_uuid()')),
        sa.Column('restaurant_id', postgresql.UUID(as_uuid=True), sa.ForeignKey('restaurants.id', ondelete='CASCADE'), nullable=False),
        sa.Column('item_name', sa.String(255), nullable=False),
        sa.Column('primary_vendor', sa.String(255), nullable=True),
        sa.Column('category', sa.String(100), nullable=True),  # Condiments, Dairy, Vegetables, etc.
        sa.Column('location', sa.String(100), nullable=True),  # Freezer, Pantry, Fridge A, etc.
        
        # Stock tracking
        sa.Column('on_hand_quantity', sa.DECIMAL(10, 3), server_default='0', nullable=False),
        sa.Column('low_stock_alert', sa.DECIMAL(10, 3), nullable=True),
        
        # Costing
        sa.Column('cost_per_unit', sa.DECIMAL(10, 2), nullable=True),
        sa.Column('average_cost', sa.DECIMAL(10, 2), nullable=True),
        
        # Units & Conversion
        sa.Column('purchase_unit', sa.String(50), nullable=True),  # gal, kg, lbs, pieces
        sa.Column('sales_unit', sa.String(50), nullable=True),  # fl oz, g, oz, pieces
        sa.Column('conversion_factor', sa.DECIMAL(10, 6), nullable=True),  # e.g., 1 gal = 128 fl oz
        
        # Additional fields
        sa.Column('sku', sa.String(100), nullable=True),
        sa.Column('bin_number', sa.String(50), nullable=True),
        sa.Column('serial_number', sa.String(100), nullable=True),
        sa.Column('expiry_date', sa.Date, nullable=True),
        
        sa.Column('created_at', sa.TIMESTAMP, server_default=sa.text('NOW()'), nullable=False),
        sa.Column('updated_at', sa.TIMESTAMP, server_default=sa.text('NOW()'), onupdate=sa.text('NOW()'), nullable=False),
    )
    op.create_index('ix_inventory_items_restaurant_id', 'inventory_items', ['restaurant_id'])
    op.create_index('ix_inventory_items_category', 'inventory_items', ['category'])
    
    # 3. CREATE MODIFIER_GROUPS TABLE
    op.create_table(
        'modifier_groups',
        sa.Column('id', postgresql.UUID(as_uuid=True), primary_key=True, server_default=sa.text('gen_random_uuid()')),
        sa.Column('restaurant_id', postgresql.UUID(as_uuid=True), sa.ForeignKey('restaurants.id', ondelete='CASCADE'), nullable=False),
        sa.Column('name', sa.String(255), nullable=False),
        sa.Column('type', sa.String(20), nullable=False),  # 'forced' or 'optional'
        sa.Column('min_selections', sa.Integer, server_default='0', nullable=False),
        sa.Column('max_selections', sa.Integer, server_default='1', nullable=False),
        sa.Column('display_order', sa.Integer, server_default='0', nullable=False),
        sa.Column('created_at', sa.TIMESTAMP, server_default=sa.text('NOW()'), nullable=False),
    )
    op.create_index('ix_modifier_groups_restaurant_id', 'modifier_groups', ['restaurant_id'])
    
    # 4. CREATE MODIFIERS TABLE
    op.create_table(
        'modifiers',
        sa.Column('id', postgresql.UUID(as_uuid=True), primary_key=True, server_default=sa.text('gen_random_uuid()')),
        sa.Column('modifier_group_id', postgresql.UUID(as_uuid=True), sa.ForeignKey('modifier_groups.id', ondelete='CASCADE'), nullable=False),
        sa.Column('name', sa.String(255), nullable=False),
        sa.Column('price', sa.DECIMAL(10, 2), server_default='0.00', nullable=False),
        sa.Column('display_order', sa.Integer, server_default='0', nullable=False),
        sa.Column('is_available', sa.Boolean, server_default='true', nullable=False),
        sa.Column('created_at', sa.TIMESTAMP, server_default=sa.text('NOW()'), nullable=False),
    )
    op.create_index('ix_modifiers_group_id', 'modifiers', ['modifier_group_id'])
    
    # 5. CREATE MENU_ITEM_MODIFIERS JUNCTION TABLE
    op.create_table(
        'menu_item_modifiers',
        sa.Column('id', postgresql.UUID(as_uuid=True), primary_key=True, server_default=sa.text('gen_random_uuid()')),
        sa.Column('menu_item_id', postgresql.UUID(as_uuid=True), sa.ForeignKey('menu_items.id', ondelete='CASCADE'), nullable=False),
        sa.Column('modifier_group_id', postgresql.UUID(as_uuid=True), sa.ForeignKey('modifier_groups.id', ondelete='CASCADE'), nullable=False),
        sa.Column('created_at', sa.TIMESTAMP, server_default=sa.text('NOW()'), nullable=False),
    )
    op.create_index('ix_menu_item_modifiers_menu_item', 'menu_item_modifiers', ['menu_item_id'])
    op.create_index('ix_menu_item_modifiers_group', 'menu_item_modifiers', ['modifier_group_id'])
    # Ensure unique combinations
    op.create_unique_constraint('uq_menu_item_modifier_group', 'menu_item_modifiers', ['menu_item_id', 'modifier_group_id'])
    
    # 6. CREATE WASTE_LOGS TABLE
    op.create_table(
        'waste_logs',
        sa.Column('id', postgresql.UUID(as_uuid=True), primary_key=True, server_default=sa.text('gen_random_uuid()')),
        sa.Column('restaurant_id', postgresql.UUID(as_uuid=True), sa.ForeignKey('restaurants.id', ondelete='CASCADE'), nullable=False),
        sa.Column('inventory_item_id', postgresql.UUID(as_uuid=True), sa.ForeignKey('inventory_items.id', ondelete='SET NULL'), nullable=True),
        sa.Column('quantity', sa.DECIMAL(10, 3), nullable=False),
        sa.Column('waste_value', sa.DECIMAL(10, 2), nullable=False),
        sa.Column('reason', sa.String(100), nullable=True),  # expired, spoiled, burnt, customer_return
        sa.Column('notes', sa.Text, nullable=True),
        sa.Column('logged_at', sa.TIMESTAMP, server_default=sa.text('NOW()'), nullable=False),
    )
    op.create_index('ix_waste_logs_restaurant_id', 'waste_logs', ['restaurant_id'])
    op.create_index('ix_waste_logs_date', 'waste_logs', ['logged_at'])
    
    # 7. CREATE RECIPES TABLE (links inventory to menu items)
    op.create_table(
        'recipes',
        sa.Column('id', postgresql.UUID(as_uuid=True), primary_key=True, server_default=sa.text('gen_random_uuid()')),
        sa.Column('menu_item_id', postgresql.UUID(as_uuid=True), sa.ForeignKey('menu_items.id', ondelete='CASCADE'), nullable=False),
        sa.Column('inventory_item_id', postgresql.UUID(as_uuid=True), sa.ForeignKey('inventory_items.id', ondelete='CASCADE'), nullable=False),
        sa.Column('quantity_per_serving', sa.DECIMAL(10, 3), nullable=False),
        sa.Column('unit', sa.String(50), nullable=False),
        sa.Column('created_at', sa.TIMESTAMP, server_default=sa.text('NOW()'), nullable=False),
    )
    op.create_index('ix_recipes_menu_item', 'recipes', ['menu_item_id'])
    op.create_index('ix_recipes_inventory_item', 'recipes', ['inventory_item_id'])


def downgrade() -> None:
    # Drop tables in reverse order (respecting foreign keys)
    op.drop_table('recipes')
    op.drop_table('waste_logs')
    op.drop_table('menu_item_modifiers')
    op.drop_table('modifiers')
    op.drop_table('modifier_groups')
    op.drop_table('inventory_items')
    op.drop_table('vendors')