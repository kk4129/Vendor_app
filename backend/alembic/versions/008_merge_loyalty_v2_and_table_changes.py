# backend/alembic/versions/008_merge_loyalty_v2_and_table_changes.py
"""
Merge loyalty_v2 and table_number changes

This migration merges two branches:
- 007_loyalty_v2: Loyalty rewards & adjustments
- ab317fc944bc: Table number string change

Revision ID: 008_merge_heads
Revises: 007_loyalty_v2, ab317fc944bc
Create Date: 2024-12-10
"""

from alembic import op
import sqlalchemy as sa


# Revision identifiers
revision = '008_merge_heads'
down_revision = ('007_loyalty_v2', 'ab317fc944bc')  # Tuple for merge
branch_labels = None
depends_on = None


def upgrade() -> None:
    """
    Merge migration - no schema changes needed.
    This just combines the two branch heads.
    """
    pass


def downgrade() -> None:
    """
    Merge migration - no schema changes to undo.
    """
    pass