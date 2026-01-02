"""Add payments table for Razorpay integration

Revision ID: add_payments_table
Revises: 
Create Date: 2025-12-25

"""
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

# revision identifiers
revision = 'add_payments_table'
down_revision = '20250101_user_addresses'
branch_labels = None
depends_on = None


def upgrade() -> None:
    # Create payments table
    op.create_table(
        'payments',
        # Primary key
        sa.Column('id', postgresql.UUID(as_uuid=True), nullable=False, 
                  server_default=sa.text('gen_random_uuid()')),
        
        # References
        sa.Column('order_id', postgresql.UUID(as_uuid=True), nullable=True),
        sa.Column('restaurant_id', postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column('user_id', postgresql.UUID(as_uuid=True), nullable=True),
        
        # Razorpay IDs
        sa.Column('razorpay_order_id', sa.String(100), nullable=False),
        sa.Column('razorpay_payment_id', sa.String(100), nullable=True),
        sa.Column('razorpay_signature', sa.String(255), nullable=True),
        
        # Payment details
        sa.Column('amount', sa.Numeric(12, 2), nullable=False),
        sa.Column('amount_display', sa.Numeric(10, 2), nullable=False),
        sa.Column('currency', sa.String(10), nullable=False, server_default='INR'),
        sa.Column('payment_method', sa.String(50), nullable=True),
        sa.Column('payment_method_details', postgresql.JSON, nullable=True),
        
        # Status
        sa.Column('status', sa.String(30), nullable=False, server_default='created'),
        sa.Column('signature_verified', sa.Boolean(), nullable=False, server_default='false'),
        
        # Error details
        sa.Column('error_code', sa.String(50), nullable=True),
        sa.Column('error_description', sa.Text(), nullable=True),
        sa.Column('error_reason', sa.String(100), nullable=True),
        
        # Additional info
        sa.Column('receipt', sa.String(100), nullable=True),
        sa.Column('notes', postgresql.JSON, nullable=True),
        sa.Column('customer_name', sa.String(255), nullable=True),
        sa.Column('customer_email', sa.String(255), nullable=True),
        sa.Column('customer_phone', sa.String(20), nullable=True),
        
        # Timestamps
        sa.Column('authorized_at', sa.DateTime(), nullable=True),
        sa.Column('captured_at', sa.DateTime(), nullable=True),
        sa.Column('failed_at', sa.DateTime(), nullable=True),
        sa.Column('refunded_at', sa.DateTime(), nullable=True),
        sa.Column('created_at', sa.DateTime(), nullable=False, 
                  server_default=sa.text('now()')),
        sa.Column('updated_at', sa.DateTime(), nullable=False, 
                  server_default=sa.text('now()')),
        
        # Refund details
        sa.Column('refund_id', sa.String(100), nullable=True),
        sa.Column('refund_amount', sa.Numeric(10, 2), nullable=True),
        sa.Column('refund_reason', sa.Text(), nullable=True),
        
        # Constraints
        sa.PrimaryKeyConstraint('id'),
        sa.ForeignKeyConstraint(['order_id'], ['orders.id'], ondelete='CASCADE'),
        sa.ForeignKeyConstraint(['restaurant_id'], ['restaurants.id'], ondelete='CASCADE'),
        sa.ForeignKeyConstraint(['user_id'], ['users.id'], ondelete='SET NULL'),
    )
    
    # Create indexes
    op.create_index('ix_payments_order_id', 'payments', ['order_id'], unique=True)
    op.create_index('ix_payments_restaurant_id', 'payments', ['restaurant_id'])
    op.create_index('ix_payments_user_id', 'payments', ['user_id'])
    op.create_index('ix_payments_razorpay_order_id', 'payments', ['razorpay_order_id'], unique=True)
    op.create_index('ix_payments_razorpay_payment_id', 'payments', ['razorpay_payment_id'], unique=True)
    op.create_index('ix_payments_status', 'payments', ['status'])
    op.create_index('ix_payments_created_at', 'payments', ['created_at'])
    
    # Add payment relationship to orders table (optional - for back_populates)
    # This is handled by the relationship in the model, not a column


def downgrade() -> None:
    # Drop indexes
    op.drop_index('ix_payments_created_at', table_name='payments')
    op.drop_index('ix_payments_status', table_name='payments')
    op.drop_index('ix_payments_razorpay_payment_id', table_name='payments')
    op.drop_index('ix_payments_razorpay_order_id', table_name='payments')
    op.drop_index('ix_payments_user_id', table_name='payments')
    op.drop_index('ix_payments_restaurant_id', table_name='payments')
    op.drop_index('ix_payments_order_id', table_name='payments')
    
    # Drop table
    op.drop_table('payments')