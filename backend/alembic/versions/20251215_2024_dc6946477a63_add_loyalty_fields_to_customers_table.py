"""add loyalty fields to customers table

Revision ID: dc6946477a63
Revises: 85db432d038d
Create Date: 2025-12-15 20:24:31.350683

"""
from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision = 'dc6946477a63'
down_revision = '85db432d038d'
branch_labels = None
depends_on = None


def upgrade():
    # Add loyalty fields to customers
    op.add_column(
        'customers',
        sa.Column(
            'loyalty_points',
            sa.Integer(),
            server_default='0',
            nullable=False
        )
    )


def downgrade():
        op.drop_column('customers', 'loyalty_points')
