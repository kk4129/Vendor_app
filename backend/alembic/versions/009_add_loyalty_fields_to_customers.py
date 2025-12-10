# backend/alembic/versions/009_add_loyalty_fields_to_customers.py
"""
Add loyalty fields to customers table

This migration adds:
- loyalty_points: Current points balance
- total_loyalty_earned: Lifetime points earned
- total_loyalty_redeemed: Lifetime points redeemed

Revision ID: 009_customer_loyalty
Revises: 008_merge_heads
Create Date: 2024-12-10
"""

from alembic import op
import sqlalchemy as sa


# Revision identifiers
revision = '009_customer_loyalty'
down_revision = '008_merge_heads'
branch_labels = None
depends_on = None


def upgrade() -> None:
    """Add loyalty fields to customers table"""
    
    # Add loyalty_points column
    op.add_column(
        'customers',
        sa.Column(
            'loyalty_points',
            sa.Integer(),
            nullable=False,
            server_default='0',
            comment='Current loyalty points balance'
        )
    )
    
    # Add total_loyalty_earned column
    op.add_column(
        'customers',
        sa.Column(
            'total_loyalty_earned',
            sa.Integer(),
            nullable=False,
            server_default='0',
            comment='Lifetime points earned'
        )
    )
    
    # Add total_loyalty_redeemed column
    op.add_column(
        'customers',
        sa.Column(
            'total_loyalty_redeemed',
            sa.Integer(),
            nullable=False,
            server_default='0',
            comment='Lifetime points redeemed'
        )
    )
    
    # Add index for loyalty_points (for sorting/filtering)
    op.create_index(
        'idx_customers_loyalty_points',
        'customers',
        ['restaurant_id', 'loyalty_points'],
        if_not_exists=True
    )
    
    print("✅ Migration 009: Added loyalty fields to customers table")


def downgrade() -> None:
    """Remove loyalty fields from customers table"""
    
    # Drop index
    op.drop_index('idx_customers_loyalty_points', table_name='customers', if_exists=True)
    
    # Drop columns
    op.drop_column('customers', 'total_loyalty_redeemed')
    op.drop_column('customers', 'total_loyalty_earned')
    op.drop_column('customers', 'loyalty_points')
    
    print("⬇️ Migration 009: Removed loyalty fields from customers table")