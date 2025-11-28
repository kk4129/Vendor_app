"""Create customers table

Revision ID: 006_create_customers
Revises: ca5913797b34
Create Date: 2024-11-23
"""
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects.postgresql import UUID, JSONB
import uuid

revision = '006_create_customers'
down_revision = 'ca5913797b34'
branch_labels = None
depends_on = None


def upgrade():
    # Create customers table
    op.create_table(
        'customers',
        
        sa.Column('id', UUID(as_uuid=True), primary_key=True, default=uuid.uuid4),
        sa.Column('restaurant_id', UUID(as_uuid=True), 
                  sa.ForeignKey('restaurants.id', ondelete='CASCADE'), 
                  nullable=False),
        
        sa.Column('phone', sa.String(20), nullable=False),
        sa.Column('name', sa.String(255), nullable=True),
        sa.Column('email', sa.String(255), nullable=True),
        
        sa.Column('total_orders', sa.Integer, default=0, nullable=False),
        sa.Column('total_spent', sa.DECIMAL(10, 2), default=0, nullable=False),
        sa.Column('average_order_value', sa.DECIMAL(10, 2), default=0, nullable=False),
        sa.Column('last_order_date', sa.TIMESTAMP, nullable=True),
        sa.Column('first_order_date', sa.TIMESTAMP, nullable=True),
        
        sa.Column('favorite_items', JSONB, default=list),
        sa.Column('delivery_addresses', JSONB, default=list),
        
        sa.Column('created_at', sa.TIMESTAMP, server_default=sa.func.now(), nullable=False),
        sa.Column('updated_at', sa.TIMESTAMP, server_default=sa.func.now(), 
                  onupdate=sa.func.now(), nullable=False)
    )
    
    op.create_index('idx_customers_restaurant', 'customers', ['restaurant_id'])
    op.create_index('idx_customers_phone', 'customers', ['phone'])
    op.create_index('idx_customers_restaurant_phone', 'customers', ['restaurant_id', 'phone'])
    
    op.create_unique_constraint(
        'uq_customers_restaurant_phone', 
        'customers', 
        ['restaurant_id', 'phone']
    )
    
    # ✅ Add SEPARATE column for restaurant-specific customer tracking
    op.add_column('orders', 
                  sa.Column('customer_record_id', UUID(as_uuid=True), 
                           sa.ForeignKey('customers.id', ondelete='SET NULL'), 
                           nullable=True,
                           comment='Links to restaurant-specific customer record'))
    
    op.create_index('idx_orders_customer_record', 'orders', ['customer_record_id'])
    
    print("✅ Customers table created successfully!")


def downgrade():
    op.drop_index('idx_orders_customer_record', 'orders')
    op.drop_column('orders', 'customer_record_id')
    
    op.drop_constraint('uq_customers_restaurant_phone', 'customers', type_='unique')
    op.drop_index('idx_customers_restaurant_phone', 'customers')
    op.drop_index('idx_customers_phone', 'customers')
    op.drop_index('idx_customers_restaurant', 'customers')
    
    op.drop_table('customers')
    
    print("✅ Customers table dropped successfully!")