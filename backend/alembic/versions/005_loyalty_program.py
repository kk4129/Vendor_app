"""add_loyalty_program_support

Revision ID: 005_loyalty_program
Revises: 004_table_management
Create Date: 2024-11-23

"""
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects.postgresql import JSONB, UUID
import uuid

# revision identifiers
revision = '005_loyalty_program'
down_revision = '004_table_management'  # Previous migration
branch_labels = None
depends_on = None


def upgrade():
    """Add loyalty program support"""
    
    # ============================================
    # 1. MODIFY RESTAURANTS TABLE
    # ============================================
    print("Adding loyalty columns to restaurants table...")
    
    op.add_column('restaurants',
        sa.Column('loyalty_enabled', sa.Boolean(), 
                  server_default='false', nullable=False)
    )
    
    op.add_column('restaurants',
        sa.Column('loyalty_config', JSONB(), nullable=True)
    )
    
    # ============================================
    # 2. MODIFY USERS TABLE
    # ============================================
    print("Adding loyalty columns to users table...")
    
    op.add_column('users',
        sa.Column('loyalty_points', sa.Integer(), 
                  server_default='0', nullable=False)
    )
    
    op.add_column('users',
        sa.Column('last_order_date', sa.TIMESTAMP(), nullable=True)
    )
    
    # Add index for faster queries on last_order_date (for expiry checks)
    op.create_index(
        'idx_users_last_order_date',
        'users',
        ['last_order_date']
    )
    
    # ============================================
    # 3. CREATE LOYALTY_TRANSACTIONS TABLE
    # ============================================
    print("Creating loyalty_transactions table...")
    
    op.create_table(
        'loyalty_transactions',
        
        # Primary key
        sa.Column('id', UUID(), primary_key=True, 
                  default=uuid.uuid4, nullable=False),
        
        # Foreign keys
        sa.Column('customer_id', UUID(), 
                  sa.ForeignKey('users.id', ondelete='CASCADE'), 
                  nullable=False),
        
        sa.Column('restaurant_id', UUID(), 
                  sa.ForeignKey('restaurants.id', ondelete='CASCADE'), 
                  nullable=False),
        
        sa.Column('order_id', UUID(), 
                  sa.ForeignKey('orders.id', ondelete='SET NULL'), 
                  nullable=True),
        
        # Transaction details
        sa.Column('transaction_type', sa.String(20), nullable=False),
        # Values: 'earn', 'redeem'
        
        sa.Column('points', sa.Integer(), nullable=False),
        # Positive for earning, negative for redemption
        
        sa.Column('balance_after', sa.Integer(), nullable=False),
        # Snapshot of balance after this transaction
        
        sa.Column('description', sa.Text(), nullable=True),
        # Human-readable description
        
        # Timestamps
        sa.Column('created_at', sa.TIMESTAMP(), 
                  server_default=sa.text('now()'), nullable=False)
    )
    
    # Create indexes for faster queries
    op.create_index(
        'idx_loyalty_transactions_customer_id',
        'loyalty_transactions',
        ['customer_id']
    )
    
    op.create_index(
        'idx_loyalty_transactions_restaurant_id',
        'loyalty_transactions',
        ['restaurant_id']
    )
    
    op.create_index(
        'idx_loyalty_transactions_created_at',
        'loyalty_transactions',
        ['created_at']
    )
    
    # Composite index for expiry queries
    op.create_index(
        'idx_loyalty_transactions_customer_created',
        'loyalty_transactions',
        ['customer_id', 'created_at']
    )
    
    print("✅ Loyalty program migration complete!")


def downgrade():
    """Remove loyalty program (rollback)"""
    
    print("Rolling back loyalty program...")
    
    # Drop tables in reverse order
    op.drop_table('loyalty_transactions')
    
    # Remove columns from users
    op.drop_index('idx_users_last_order_date', table_name='users')
    op.drop_column('users', 'last_order_date')
    op.drop_column('users', 'loyalty_points')
    
    # Remove columns from restaurants
    op.drop_column('restaurants', 'loyalty_config')
    op.drop_column('restaurants', 'loyalty_enabled')
    
    print("✅ Rollback complete!")
