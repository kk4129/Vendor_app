"""merge_heads

Revision ID: f6a658f89264
Revises: ab317fc944bc, add_order_item_status
Create Date: 2025-12-09 01:06:15.733842

"""
from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision = 'f6a658f89264'
down_revision = ('ab317fc944bc', 'add_order_item_status')
branch_labels = None
depends_on = None


def upgrade() -> None:
    pass


def downgrade() -> None:
    pass