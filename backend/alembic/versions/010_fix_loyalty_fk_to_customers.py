# backend/alembic/versions/010_fix_loyalty_fk_to_customers.py
"""
Fix loyalty foreign keys to reference customers table instead of users

The loyalty_transactions and loyalty_adjustments tables should reference
the customers table, not the users table.

NOTE: This migration clears existing loyalty data since it references users table.

Revision ID: 010_fix_loyalty_fk
Revises: 009_customer_loyalty
Create Date: 2024-12-10
"""

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects.postgresql import UUID


# Revision identifiers
revision = '010_fix_loyalty_fk'
down_revision = '009_customer_loyalty'
branch_labels = None
depends_on = None


def upgrade() -> None:
    """Fix foreign keys to reference customers instead of users"""
    
    # =========================================================================
    # 1. CLEAR EXISTING DATA (references wrong table)
    # =========================================================================
    
    # Delete all existing loyalty transactions (they reference users, not customers)
    op.execute("DELETE FROM loyalty_transactions")
    
    # Delete all existing loyalty adjustments (they reference users, not customers)
    op.execute("DELETE FROM loyalty_adjustments")
    
    print("⚠️  Cleared existing loyalty data (referenced users table)")
    
    # =========================================================================
    # 2. FIX loyalty_transactions TABLE
    # =========================================================================
    
    # Drop old foreign key constraint
    op.drop_constraint(
        'loyalty_transactions_customer_id_fkey',
        'loyalty_transactions',
        type_='foreignkey'
    )
    
    # Create new foreign key constraint pointing to customers
    op.create_foreign_key(
        'loyalty_transactions_customer_id_fkey',
        'loyalty_transactions',
        'customers',
        ['customer_id'],
        ['id'],
        ondelete='CASCADE'
    )
    
    # =========================================================================
    # 3. FIX loyalty_adjustments TABLE
    # =========================================================================
    
    # Drop old foreign key constraint for customer_id
    op.drop_constraint(
        'loyalty_adjustments_customer_id_fkey',
        'loyalty_adjustments',
        type_='foreignkey'
    )
    
    # Create new foreign key constraint pointing to customers
    op.create_foreign_key(
        'loyalty_adjustments_customer_id_fkey',
        'loyalty_adjustments',
        'customers',
        ['customer_id'],
        ['id'],
        ondelete='CASCADE'
    )
    
    print("✅ Migration 010: Fixed loyalty foreign keys to reference customers table")


def downgrade() -> None:
    """Revert foreign keys back to users table"""
    
    # Clear data first
    op.execute("DELETE FROM loyalty_transactions")
    op.execute("DELETE FROM loyalty_adjustments")
    
    # =========================================================================
    # 1. REVERT loyalty_transactions TABLE
    # =========================================================================
    
    op.drop_constraint(
        'loyalty_transactions_customer_id_fkey',
        'loyalty_transactions',
        type_='foreignkey'
    )
    
    op.create_foreign_key(
        'loyalty_transactions_customer_id_fkey',
        'loyalty_transactions',
        'users',
        ['customer_id'],
        ['id'],
        ondelete='CASCADE'
    )
    
    # =========================================================================
    # 2. REVERT loyalty_adjustments TABLE
    # =========================================================================
    
    op.drop_constraint(
        'loyalty_adjustments_customer_id_fkey',
        'loyalty_adjustments',
        type_='foreignkey'
    )
    
    op.create_foreign_key(
        'loyalty_adjustments_customer_id_fkey',
        'loyalty_adjustments',
        'users',
        ['customer_id'],
        ['id'],
        ondelete='CASCADE'
    )
    
    print("⬇️ Migration 010: Reverted loyalty foreign keys to users table")