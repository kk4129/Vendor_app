"""merge loyalty and previous migration

Revision ID: ca5913797b34
Revises: 005_loyalty_program, ab651b4845bb
Create Date: 2025-11-23 12:02:46.534273

"""
from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision = 'ca5913797b34'
down_revision = ('005_loyalty_program', 'ab651b4845bb')
branch_labels = None
depends_on = None


def upgrade() -> None:
    pass


def downgrade() -> None:
    pass