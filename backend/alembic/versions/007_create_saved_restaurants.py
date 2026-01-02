"""Create saved_restaurants table

Revision ID: 004_create_saved_restaurants
Revises: 003_create_cart_tables
Create Date: 2024-12-27

"""
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

# revision identifiers, used by Alembic.
revision = '004_create_saved_restaurants'
down_revision = 'add_payments_table'  # Adjust based on your last migration
branch_labels = None
depends_on = None


def upgrade() -> None:
    # Create saved_restaurants table
    op.create_table(
        'saved_restaurants',
        sa.Column('id', postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column('user_id', postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column('restaurant_id', postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column('is_saved', sa.Boolean(), nullable=False, default=True),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        
        # Primary key
        sa.PrimaryKeyConstraint('id'),
        
        # Foreign keys
        sa.ForeignKeyConstraint(['user_id'], ['users.id'], ondelete='CASCADE'),
        sa.ForeignKeyConstraint(['restaurant_id'], ['restaurants.id'], ondelete='CASCADE'),
        
        # Unique constraint - each user can save a restaurant only once
        sa.UniqueConstraint('user_id', 'restaurant_id', name='uq_user_restaurant_saved'),
    )
    
    # Create indexes
    op.create_index('ix_saved_restaurants_user_id', 'saved_restaurants', ['user_id'])
    op.create_index('ix_saved_restaurants_restaurant_id', 'saved_restaurants', ['restaurant_id'])
    op.create_index('ix_saved_restaurants_user_saved', 'saved_restaurants', ['user_id', 'is_saved'])


def downgrade() -> None:
    # Drop indexes
    op.drop_index('ix_saved_restaurants_user_saved', table_name='saved_restaurants')
    op.drop_index('ix_saved_restaurants_restaurant_id', table_name='saved_restaurants')
    op.drop_index('ix_saved_restaurants_user_id', table_name='saved_restaurants')
    
    # Drop table
    op.drop_table('saved_restaurants')