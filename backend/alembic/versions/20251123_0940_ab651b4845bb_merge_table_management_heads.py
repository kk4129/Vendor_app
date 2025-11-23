"""merge table management heads

Revision ID: ab651b4845bb
Revises: 004_table_management, 18e9820203cc
Create Date: 2025-11-23 09:40:14.909896

"""
from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision = 'ab651b4845bb'
down_revision = ('004_table_management', '18e9820203cc')
branch_labels = None
depends_on = None


def upgrade() -> None:
    pass


def downgrade() -> None:
    pass