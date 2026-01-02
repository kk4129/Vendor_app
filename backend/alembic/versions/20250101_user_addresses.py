"""create user addresses table

Revision ID: 20250101_user_addresses
Revises: <previous_revision_id>
Create Date: 2025-01-01 00:00:00.000000

"""
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

# revision identifiers, used by Alembic.
revision = '20250101_user_addresses'
down_revision = '003_create_cart_tables'  # Update this to your latest migration revision
branch_labels = None
depends_on = None


def upgrade() -> None:
    # Create address_type enum
    address_type_enum = postgresql.ENUM('home', 'office', 'other', name='addresstype', create_type=False)
    address_type_enum.create(op.get_bind(), checkfirst=True)
    
    # Create user_addresses table
    op.create_table(
        'user_addresses',
        sa.Column('id', postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column('user_id', postgresql.UUID(as_uuid=True), nullable=False),
        
        # Address details
        sa.Column('label', sa.String(50), nullable=False),
        sa.Column('address_type', postgresql.ENUM('home', 'office', 'other', name='addresstype', create_type=False), nullable=False, server_default='home'),
        
        # Contact info
        sa.Column('full_name', sa.String(100), nullable=True),
        sa.Column('phone', sa.String(15), nullable=True),
        
        # Address components
        sa.Column('address_line1', sa.String(255), nullable=False),
        sa.Column('address_line2', sa.String(255), nullable=True),
        sa.Column('city', sa.String(100), nullable=False),
        sa.Column('state', sa.String(100), nullable=False),
        sa.Column('pincode', sa.String(10), nullable=False),
        sa.Column('country', sa.String(50), nullable=False, server_default='India'),
        
        # Geolocation
        sa.Column('latitude', sa.Numeric(10, 8), nullable=True),
        sa.Column('longitude', sa.Numeric(11, 8), nullable=True),
        
        # Instructions
        sa.Column('delivery_instructions', sa.Text(), nullable=True),
        
        # Flags
        sa.Column('is_default', sa.Boolean(), nullable=False, server_default='false'),
        sa.Column('is_active', sa.Boolean(), nullable=False, server_default='true'),
        
        # Timestamps
        sa.Column('created_at', sa.DateTime(), nullable=False, server_default=sa.text('CURRENT_TIMESTAMP')),
        sa.Column('updated_at', sa.DateTime(), nullable=False, server_default=sa.text('CURRENT_TIMESTAMP')),
        
        # Constraints
        sa.PrimaryKeyConstraint('id'),
        sa.ForeignKeyConstraint(['user_id'], ['users.id'], ondelete='CASCADE'),
    )
    
    # Create indexes
    op.create_index('ix_user_addresses_user_id', 'user_addresses', ['user_id'])
    op.create_index('ix_user_addresses_city', 'user_addresses', ['city'])
    op.create_index('ix_user_addresses_pincode', 'user_addresses', ['pincode'])
    
    # Create partial unique index for default address per user
    # Only one address can be default per user
    op.execute("""
        CREATE UNIQUE INDEX ix_user_addresses_default_per_user 
        ON user_addresses (user_id) 
        WHERE is_default = true AND is_active = true
    """)


def downgrade() -> None:
    # Drop indexes
    op.execute("DROP INDEX IF EXISTS ix_user_addresses_default_per_user")
    op.drop_index('ix_user_addresses_pincode', table_name='user_addresses')
    op.drop_index('ix_user_addresses_city', table_name='user_addresses')
    op.drop_index('ix_user_addresses_user_id', table_name='user_addresses')
    
    # Drop table
    op.drop_table('user_addresses')
    
    # Drop enum type
    op.execute("DROP TYPE IF EXISTS addresstype")