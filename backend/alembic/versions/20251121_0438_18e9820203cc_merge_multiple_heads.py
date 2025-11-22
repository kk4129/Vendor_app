"""merge multiple heads

Revision ID: 18e9820203cc
Revises: 002_inventory_system, 003_add_updated_at
Create Date: 2025-11-21 04:38:09.295968

"""
from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision = '18e9820203cc'
down_revision = ('002_inventory_system', '003_add_updated_at')
branch_labels = None
depends_on = None


def upgrade() -> None:
    pass


def downgrade() -> None:
    pass