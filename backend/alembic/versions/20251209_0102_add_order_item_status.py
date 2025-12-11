"""Add status column to order_items table

Revision ID: add_order_item_status
Revises: 186d12381d79
Create Date: 2024-12-09

"""
from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision = 'add_order_item_status'
down_revision = '186d12381d79'  # Points to your existing orders migration
branch_labels = None
depends_on = None


def upgrade() -> None:
    # Add status column to order_items table
    op.add_column(
        'order_items',
        sa.Column(
            'status',
            sa.String(length=20),
            nullable=False,
            server_default='pending',
            comment='pending, accepted, preparing, ready, served, cancelled'
        )
    )
    
    # Create index for faster status queries
    op.create_index(
        'ix_order_items_status',
        'order_items',
        ['status'],
        unique=False
    )


def downgrade() -> None:
    op.drop_index('ix_order_items_status', table_name='order_items')
    op.drop_column('order_items', 'status')