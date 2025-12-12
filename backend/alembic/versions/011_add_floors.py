"""Add floors table

Revision ID: add_floors_table
Revises: [YOUR_PREVIOUS_REVISION]
Create Date: 2025-12-11

"""
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

# revision identifiers
revision = 'add_floors_table'
down_revision = '010_fix_loyalty_fk'  # UPDATE THIS to your last migration revision ID
branch_labels = None
depends_on = None


def upgrade() -> None:
    # Create floors table
    op.create_table(
        'floors',
        sa.Column('id', postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column('restaurant_id', postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column('name', sa.String(100), nullable=False),
        sa.Column('display_order', sa.Integer(), nullable=False, server_default='0'),
        sa.Column('is_active', sa.Boolean(), nullable=False, server_default='true'),
        sa.Column('created_at', sa.TIMESTAMP(), server_default=sa.text('now()'), nullable=False),
        sa.Column('updated_at', sa.TIMESTAMP(), server_default=sa.text('now()'), nullable=False),
        sa.ForeignKeyConstraint(['restaurant_id'], ['restaurants.id'], ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('id'),
        sa.UniqueConstraint('restaurant_id', 'name', name='uq_restaurant_floor_name')
    )
    
    # Create index for faster lookups
    op.create_index('ix_floors_restaurant_id', 'floors', ['restaurant_id'])


def downgrade() -> None:
    op.drop_index('ix_floors_restaurant_id', table_name='floors')
    op.drop_table('floors')