"""create cart tables

Revision ID: 003_create_cart_tables
Revises: 
Create Date: 2024-01-15

"""
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

# revision identifiers
revision = '003_create_cart_tables'
down_revision = '85db432d038d'
branch_labels = None
depends_on = None



def upgrade():
    # Create carts table
    op.create_table(
        'carts',
        sa.Column('id', postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column('user_id', postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column('restaurant_id', postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column('status', sa.String(20), nullable=False, server_default='in_cart'),
        sa.Column('order_type', sa.String(20), nullable=False, server_default='delivery'),
        sa.Column('delivery_address', sa.String(500), nullable=True),
        sa.Column('delivery_instructions', sa.String(255), nullable=True),
        sa.Column('subtotal', sa.Numeric(10, 2), nullable=False, server_default='0.00'),
        sa.Column('discount_amount', sa.Numeric(10, 2), server_default='0.00'),
        sa.Column('delivery_charges', sa.Numeric(10, 2), server_default='0.00'),
        sa.Column('tax_amount', sa.Numeric(10, 2), server_default='0.00'),
        sa.Column('total_amount', sa.Numeric(10, 2), nullable=False, server_default='0.00'),
        sa.Column('coupon_code', sa.String(50), nullable=True),
        sa.Column('special_instructions', sa.String(500), nullable=True),
        sa.Column('created_at', sa.DateTime(), nullable=False, server_default=sa.func.now()),
        sa.Column('updated_at', sa.DateTime(), nullable=False, server_default=sa.func.now()),
        sa.PrimaryKeyConstraint('id'),
        sa.ForeignKeyConstraint(['user_id'], ['users.id'], ondelete='CASCADE'),
        sa.ForeignKeyConstraint(['restaurant_id'], ['restaurants.id'], ondelete='CASCADE'),
    )
    
    # Create indexes for carts
    op.create_index('ix_carts_user_id', 'carts', ['user_id'])
    op.create_index('ix_carts_restaurant_id', 'carts', ['restaurant_id'])
    op.create_index('ix_carts_status', 'carts', ['status'])
    op.create_index('ix_carts_user_restaurant_status', 'carts', ['user_id', 'restaurant_id', 'status'])
    
    # Create cart_items table
    op.create_table(
        'cart_items',
        sa.Column('id', postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column('cart_id', postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column('menu_item_id', postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column('item_name', sa.String(255), nullable=False),
        sa.Column('item_image_url', sa.String(500), nullable=True),
        sa.Column('item_type', sa.String(10), nullable=False),
        sa.Column('quantity', sa.Integer(), nullable=False, server_default='1'),
        sa.Column('unit_price', sa.Numeric(10, 2), nullable=False),
        sa.Column('total_price', sa.Numeric(10, 2), nullable=False),
        sa.Column('variant_name', sa.String(100), nullable=True),
        sa.Column('variant_price', sa.Numeric(10, 2), nullable=True),
        sa.Column('addons', postgresql.JSON(), nullable=True),
        sa.Column('addons_total', sa.Numeric(10, 2), server_default='0.00'),
        sa.Column('special_instructions', sa.String(255), nullable=True),
        sa.Column('created_at', sa.DateTime(), nullable=False, server_default=sa.func.now()),
        sa.Column('updated_at', sa.DateTime(), nullable=False, server_default=sa.func.now()),
        sa.PrimaryKeyConstraint('id'),
        sa.ForeignKeyConstraint(['cart_id'], ['carts.id'], ondelete='CASCADE'),
        sa.ForeignKeyConstraint(['menu_item_id'], ['menu_items.id'], ondelete='CASCADE'),
    )
    
    # Create indexes for cart_items
    op.create_index('ix_cart_items_cart_id', 'cart_items', ['cart_id'])
    op.create_index('ix_cart_items_menu_item_id', 'cart_items', ['menu_item_id'])


def downgrade():
    op.drop_table('cart_items')
    op.drop_table('carts')