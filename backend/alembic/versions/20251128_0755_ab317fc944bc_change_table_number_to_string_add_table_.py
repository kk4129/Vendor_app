"""change_table_number_to_string_add_table_id

Revision ID: ab317fc944bc
Revises: 006_create_customers
Create Date: 2025-11-28 07:55:23.512578

"""
from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision = 'ab317fc944bc'
down_revision = '006_create_customers'
branch_labels = None
depends_on = None

"""change_table_number_to_string_add_table_id

Revision ID: xxxx
Revises: yyyy
Create Date: 2025-11-28
"""
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects.postgresql import UUID




def upgrade():
    # Step 1: Add table_id column
    op.add_column('orders', sa.Column('table_id', UUID(as_uuid=True), nullable=True))
    
    # Step 2: Create foreign key
    op.create_foreign_key(
        'fk_orders_table_id',
        'orders', 'tables',
        ['table_id'], ['id'],
        ondelete='SET NULL'
    )
    
    # Step 3: Create index
    op.create_index('ix_orders_table_id', 'orders', ['table_id'])
    
    # Step 4: Change table_number from Integer to String
    # First, convert existing integer values to string
    op.execute("ALTER TABLE orders ALTER COLUMN table_number TYPE VARCHAR(20) USING table_number::VARCHAR")


def downgrade():
    # Reverse the changes
    op.drop_index('ix_orders_table_id', 'orders')
    op.drop_constraint('fk_orders_table_id', 'orders', type_='foreignkey')
    op.drop_column('orders', 'table_id')
    op.execute("ALTER TABLE orders ALTER COLUMN table_number TYPE INTEGER USING table_number::INTEGER")