"""merge floors and order heads

Revision ID: 85db432d038d
Revises: add_floors_table, f6a658f89264
Create Date: 2025-12-15 20:14:34.227700

"""
from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision = '85db432d038d'
down_revision = ('add_floors_table', 'f6a658f89264')
branch_labels = None
depends_on = None


def upgrade() -> None:
    pass


def downgrade() -> None:
    pass