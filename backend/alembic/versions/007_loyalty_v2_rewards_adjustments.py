# backend/alembic/versions/007_loyalty_v2_rewards_adjustments.py
"""
Loyalty Program V2 - Rewards & Adjustments

This migration:
1. Adds reference_id, reference_type, metadata columns to loyalty_transactions
2. Creates loyalty_rewards table for reward catalog
3. Creates loyalty_adjustments table for manual adjustments
4. Adds composite indexes for performance

Revision ID: 007_loyalty_v2
Revises: 006_create_customers_table
Create Date: 2024-12-10
"""

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects.postgresql import UUID, JSONB


# Revision identifiers
revision = '007_loyalty_v2'
down_revision = '006_create_customers'  # Points to 006_create_customers_table.py
branch_labels = None
depends_on = None


def upgrade() -> None:
    """
    Apply migration:
    - Add columns to loyalty_transactions
    - Create loyalty_rewards table
    - Create loyalty_adjustments table
    - Add indexes
    """
    
    # =========================================================================
    # 1. ADD COLUMNS TO EXISTING loyalty_transactions TABLE
    # =========================================================================
    
    # Add reference_id column
    op.add_column(
        'loyalty_transactions',
        sa.Column(
            'reference_id',
            UUID(as_uuid=True),
            nullable=True,
            comment='ID of related entity (adjustment, reward, bonus rule)'
        )
    )
    
    # Add reference_type column
    op.add_column(
        'loyalty_transactions',
        sa.Column(
            'reference_type',
            sa.String(50),
            nullable=True,
            comment='Type of reference: adjustment, reward, bonus, tier_upgrade'
        )
    )
    
    # Add extra_data column (JSONB) - Note: 'metadata' is reserved in SQLAlchemy
    op.add_column(
        'loyalty_transactions',
        sa.Column(
            'extra_data',
            JSONB,
            nullable=True,
            server_default='{}',
            comment='Additional transaction data as JSON'
        )
    )
    
    # Add composite indexes for loyalty_transactions (if not exists)
    op.create_index(
        'idx_loyalty_trans_customer_created',
        'loyalty_transactions',
        ['customer_id', sa.text('created_at DESC')],
        if_not_exists=True
    )
    
    op.create_index(
        'idx_loyalty_trans_restaurant_created',
        'loyalty_transactions',
        ['restaurant_id', sa.text('created_at DESC')],
        if_not_exists=True
    )
    
    # =========================================================================
    # 2. CREATE loyalty_rewards TABLE
    # =========================================================================
    
    op.create_table(
        'loyalty_rewards',
        
        # Primary Key
        sa.Column(
            'id',
            UUID(as_uuid=True),
            primary_key=True,
            server_default=sa.text('gen_random_uuid()')
        ),
        
        # Foreign Keys
        sa.Column(
            'restaurant_id',
            UUID(as_uuid=True),
            sa.ForeignKey('restaurants.id', ondelete='CASCADE'),
            nullable=False,
            index=True
        ),
        sa.Column(
            'menu_item_id',
            UUID(as_uuid=True),
            sa.ForeignKey('menu_items.id', ondelete='SET NULL'),
            nullable=True
        ),
        
        # Reward Information
        sa.Column('name', sa.String(100), nullable=False),
        sa.Column('description', sa.Text, nullable=True),
        sa.Column('points_required', sa.Integer, nullable=False),
        sa.Column(
            'reward_type',
            sa.String(30),
            nullable=False,
            comment='Type: free_item, discount_flat, discount_percent, free_delivery, upgrade'
        ),
        sa.Column(
            'reward_value',
            JSONB,
            nullable=False,
            server_default='{}',
            comment='Type-specific reward configuration'
        ),
        sa.Column('image_url', sa.Text, nullable=True),
        
        # Availability & Status
        sa.Column('is_active', sa.Boolean, nullable=False, server_default='true'),
        sa.Column(
            'usage_limit',
            sa.Integer,
            nullable=True,
            comment='Maximum total redemptions (null = unlimited)'
        ),
        sa.Column('usage_count', sa.Integer, nullable=False, server_default='0'),
        sa.Column(
            'per_customer_limit',
            sa.Integer,
            nullable=True,
            comment='Max redemptions per customer (null = unlimited)'
        ),
        
        # Validity Period
        sa.Column('valid_from', sa.DateTime, nullable=True),
        sa.Column('valid_until', sa.DateTime, nullable=True),
        
        # Display & Terms
        sa.Column('display_order', sa.Integer, nullable=False, server_default='0'),
        sa.Column('terms_conditions', sa.Text, nullable=True),
        
        # Timestamps
        sa.Column(
            'created_at',
            sa.DateTime,
            nullable=False,
            server_default=sa.text('NOW()')
        ),
        sa.Column(
            'updated_at',
            sa.DateTime,
            nullable=False,
            server_default=sa.text('NOW()')
        ),
        
        # Table comment
        comment='Loyalty reward catalog for point redemption'
    )
    
    # Indexes for loyalty_rewards
    op.create_index(
        'idx_loyalty_rewards_restaurant_active',
        'loyalty_rewards',
        ['restaurant_id', 'is_active']
    )
    
    op.create_index(
        'idx_loyalty_rewards_display_order',
        'loyalty_rewards',
        ['restaurant_id', 'display_order']
    )
    
    # =========================================================================
    # 3. CREATE loyalty_adjustments TABLE
    # =========================================================================
    
    op.create_table(
        'loyalty_adjustments',
        
        # Primary Key
        sa.Column(
            'id',
            UUID(as_uuid=True),
            primary_key=True,
            server_default=sa.text('gen_random_uuid()')
        ),
        
        # Foreign Keys
        sa.Column(
            'customer_id',
            UUID(as_uuid=True),
            sa.ForeignKey('users.id', ondelete='CASCADE'),
            nullable=False,
            index=True
        ),
        sa.Column(
            'restaurant_id',
            UUID(as_uuid=True),
            sa.ForeignKey('restaurants.id', ondelete='CASCADE'),
            nullable=False,
            index=True
        ),
        sa.Column(
            'adjusted_by',
            UUID(as_uuid=True),
            sa.ForeignKey('users.id', ondelete='SET NULL'),
            nullable=True,
            index=True
        ),
        
        # Adjustment Data
        sa.Column(
            'adjustment_type',
            sa.String(10),
            nullable=False,
            comment="Type: 'add' or 'deduct'"
        ),
        sa.Column(
            'points',
            sa.Integer,
            nullable=False,
            comment='Absolute points value (always positive)'
        ),
        sa.Column('balance_before', sa.Integer, nullable=False),
        sa.Column('balance_after', sa.Integer, nullable=False),
        
        # Reason & Notes
        sa.Column('reason', sa.String(50), nullable=False),
        sa.Column('notes', sa.Text, nullable=True),
        
        # Timestamp
        sa.Column(
            'created_at',
            sa.DateTime,
            nullable=False,
            server_default=sa.text('NOW()'),
            index=True
        ),
        
        # Table comment
        comment='Manual loyalty point adjustments with audit trail'
    )
    
    # Indexes for loyalty_adjustments
    op.create_index(
        'idx_loyalty_adj_customer_created',
        'loyalty_adjustments',
        ['customer_id', sa.text('created_at DESC')]
    )
    
    op.create_index(
        'idx_loyalty_adj_restaurant_created',
        'loyalty_adjustments',
        ['restaurant_id', sa.text('created_at DESC')]
    )
    
    op.create_index(
        'idx_loyalty_adj_adjuster_created',
        'loyalty_adjustments',
        ['adjusted_by', sa.text('created_at DESC')]
    )
    
    print("✅ Migration 007: Loyalty V2 - Created rewards & adjustments tables")


def downgrade() -> None:
    """
    Rollback migration:
    - Drop loyalty_adjustments table
    - Drop loyalty_rewards table
    - Remove added columns from loyalty_transactions
    """
    
    # =========================================================================
    # 1. DROP loyalty_adjustments TABLE
    # =========================================================================
    
    op.drop_index('idx_loyalty_adj_adjuster_created', table_name='loyalty_adjustments')
    op.drop_index('idx_loyalty_adj_restaurant_created', table_name='loyalty_adjustments')
    op.drop_index('idx_loyalty_adj_customer_created', table_name='loyalty_adjustments')
    op.drop_table('loyalty_adjustments')
    
    # =========================================================================
    # 2. DROP loyalty_rewards TABLE
    # =========================================================================
    
    op.drop_index('idx_loyalty_rewards_display_order', table_name='loyalty_rewards')
    op.drop_index('idx_loyalty_rewards_restaurant_active', table_name='loyalty_rewards')
    op.drop_table('loyalty_rewards')
    
    # =========================================================================
    # 3. REMOVE COLUMNS FROM loyalty_transactions
    # =========================================================================
    
    # Drop indexes first (if they exist)
    op.drop_index(
        'idx_loyalty_trans_restaurant_created',
        table_name='loyalty_transactions',
        if_exists=True
    )
    op.drop_index(
        'idx_loyalty_trans_customer_created',
        table_name='loyalty_transactions',
        if_exists=True
    )
    
    # Drop columns
    op.drop_column('loyalty_transactions', 'extra_data')
    op.drop_column('loyalty_transactions', 'reference_type')
    op.drop_column('loyalty_transactions', 'reference_id')
    
    print("⬇️ Migration 007: Rolled back Loyalty V2")