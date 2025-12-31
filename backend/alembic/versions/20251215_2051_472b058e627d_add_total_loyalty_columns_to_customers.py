"""add total_loyalty_columns_to_customers

Revision ID: 472b058e627d
Revises: dc6946477a63
Create Date: 2025-12-15 20:51:24.617035

"""
from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision = '472b058e627d'
down_revision = 'dc6946477a63'
branch_labels = None
depends_on = None


def upgrade():
    op.add_column('customers', sa.Column('total_loyalty_earned', sa.Integer(), server_default='0', nullable=False))
    op.add_column('customers', sa.Column('total_loyalty_redeemed', sa.Integer(), server_default='0', nullable=False))

def downgrade():
    op.drop_column('customers', 'total_loyalty_earned')
    op.drop_column('customers', 'total_loyalty_redeemed')
