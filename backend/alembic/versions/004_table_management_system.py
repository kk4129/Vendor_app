"""add table management system

Revision ID: 004_table_management
Revises: 003_add_updated_at
Create Date: 2024-11-22 16:00:00.000000

"""
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

# revision identifiers, used by Alembic.
revision = '004_table_management'
down_revision = '003_add_updated_at'
branch_labels = None
depends_on = None


def upgrade() -> None:
    # Create tables table
    op.create_table(
        'tables',
        sa.Column('id', postgresql.UUID(as_uuid=True), primary_key=True, server_default=sa.text('gen_random_uuid()')),
        sa.Column('restaurant_id', postgresql.UUID(as_uuid=True), sa.ForeignKey('restaurants.id', ondelete='CASCADE'), nullable=False),
        
        # Simple identification
        sa.Column('number', sa.String(10), nullable=False),
        sa.Column('capacity', sa.Integer, nullable=False),
        sa.Column('floor', sa.String(50), nullable=True),
        
        # Visual position (for drag-drop UI)
        sa.Column('x', sa.DECIMAL(10, 2), nullable=True),
        sa.Column('y', sa.DECIMAL(10, 2), nullable=True),
        
        # Current status
        sa.Column('status', sa.String(20), nullable=False, server_default='available'),
        
        # Currently assigned
        sa.Column('current_bill', sa.DECIMAL(10, 2), server_default='0'),
        sa.Column('current_guests', sa.Integer, nullable=True),
        sa.Column('occupied_since', sa.TIMESTAMP, nullable=True),
        
        sa.Column('is_active', sa.Boolean, nullable=False, server_default='true'),
        sa.Column('created_at', sa.TIMESTAMP, nullable=False, server_default=sa.text('NOW()')),
        sa.Column('updated_at', sa.TIMESTAMP, nullable=False, server_default=sa.text('NOW()')),
        
        sa.UniqueConstraint('restaurant_id', 'number', name='uq_restaurant_table_number')
    )
    
    # Create indexes for tables
    op.create_index('ix_tables_restaurant_id', 'tables', ['restaurant_id'])
    op.create_index('ix_tables_status', 'tables', ['status'])
    op.create_index('ix_tables_floor', 'tables', ['floor'])
    
    # Create table_sessions table
    op.create_table(
        'table_sessions',
        sa.Column('id', postgresql.UUID(as_uuid=True), primary_key=True, server_default=sa.text('gen_random_uuid()')),
        sa.Column('restaurant_id', postgresql.UUID(as_uuid=True), sa.ForeignKey('restaurants.id', ondelete='CASCADE'), nullable=False),
        sa.Column('table_id', postgresql.UUID(as_uuid=True), sa.ForeignKey('tables.id', ondelete='CASCADE'), nullable=False),
        
        # When & Who
        sa.Column('seated_at', sa.TIMESTAMP, nullable=False, server_default=sa.text('NOW()')),
        sa.Column('completed_at', sa.TIMESTAMP, nullable=True),
        sa.Column('guest_count', sa.Integer, nullable=True),
        sa.Column('waiter_id', postgresql.UUID(as_uuid=True), nullable=True),
        # Money
        sa.Column('total_amount', sa.DECIMAL(10, 2), server_default='0'),
        sa.Column('payment_status', sa.String(20), server_default='pending'),
        
        # Simple status
        sa.Column('status', sa.String(20), nullable=False, server_default='active'),
        
        sa.Column('created_at', sa.TIMESTAMP, nullable=False, server_default=sa.text('NOW()')),
        sa.Column('updated_at', sa.TIMESTAMP, nullable=False, server_default=sa.text('NOW()'))
    )
    
    # Create indexes for table_sessions
    op.create_index('ix_table_sessions_restaurant_id', 'table_sessions', ['restaurant_id'])
    op.create_index('ix_table_sessions_table_id', 'table_sessions', ['table_id'])
    op.create_index('ix_table_sessions_status', 'table_sessions', ['status'])
    op.create_index('ix_table_sessions_seated_at', 'table_sessions', ['seated_at'])
    
    # Create reservations table
    op.create_table(
        'reservations',
        sa.Column('id', postgresql.UUID(as_uuid=True), primary_key=True, server_default=sa.text('gen_random_uuid()')),
        sa.Column('restaurant_id', postgresql.UUID(as_uuid=True), sa.ForeignKey('restaurants.id', ondelete='CASCADE'), nullable=False),
        sa.Column('table_id', postgresql.UUID(as_uuid=True), sa.ForeignKey('tables.id', ondelete='SET NULL'), nullable=True),
        
        # Customer (simple)
        sa.Column('customer_name', sa.String(255), nullable=False),
        sa.Column('customer_phone', sa.String(20), nullable=False),
        sa.Column('guest_count', sa.Integer, nullable=False),
        
        # When
        sa.Column('reservation_datetime', sa.TIMESTAMP, nullable=False),
        
        # Status
        sa.Column('status', sa.String(20), nullable=False, server_default='confirmed'),
        
        # Reminders
        sa.Column('sms_sent', sa.Boolean, server_default='false'),
        sa.Column('sms_sent_at', sa.TIMESTAMP, nullable=True),
        
        # Notes
        sa.Column('special_requests', sa.Text, nullable=True),
        
        sa.Column('created_at', sa.TIMESTAMP, nullable=False, server_default=sa.text('NOW()')),
        sa.Column('updated_at', sa.TIMESTAMP, nullable=False, server_default=sa.text('NOW()'))
    )
    
    # Create indexes for reservations
    op.create_index('ix_reservations_restaurant_id', 'reservations', ['restaurant_id'])
    op.create_index('ix_reservations_table_id', 'reservations', ['table_id'])
    op.create_index('ix_reservations_datetime', 'reservations', ['reservation_datetime'])
    op.create_index('ix_reservations_status', 'reservations', ['status'])


def downgrade() -> None:
    op.drop_index('ix_reservations_status', table_name='reservations')
    op.drop_index('ix_reservations_datetime', table_name='reservations')
    op.drop_index('ix_reservations_table_id', table_name='reservations')
    op.drop_index('ix_reservations_restaurant_id', table_name='reservations')
    op.drop_table('reservations')
    
    op.drop_index('ix_table_sessions_seated_at', table_name='table_sessions')
    op.drop_index('ix_table_sessions_status', table_name='table_sessions')
    op.drop_index('ix_table_sessions_table_id', table_name='table_sessions')
    op.drop_index('ix_table_sessions_restaurant_id', table_name='table_sessions')
    op.drop_table('table_sessions')
    
    op.drop_index('ix_tables_floor', table_name='tables')
    op.drop_index('ix_tables_status', table_name='tables')
    op.drop_index('ix_tables_restaurant_id', table_name='tables')
    op.drop_table('tables')