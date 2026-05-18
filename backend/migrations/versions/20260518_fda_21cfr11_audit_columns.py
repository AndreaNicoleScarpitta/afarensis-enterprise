"""fda_21cfr11_audit_compliance_columns

Adds entry_hash and reason_for_change columns to audit_logs for
21 CFR Part 11 §11.10(e) tamper-evident audit trail compliance.

Revision ID: fda21cfr11_001
Revises: b56166089a76
Create Date: 2026-05-18

"""
from alembic import op
import sqlalchemy as sa


revision = 'fda21cfr11_001'
down_revision = 'b56166089a76'
branch_labels = None
depends_on = None


def upgrade() -> None:
    # entry_hash: SHA-256 of the entry's canonical fields for tamper detection
    op.add_column(
        'audit_logs',
        sa.Column('entry_hash', sa.String(length=64), nullable=True)
    )
    # reason_for_change: 21 CFR Part 11 justification for data modifications
    op.add_column(
        'audit_logs',
        sa.Column('reason_for_change', sa.Text(), nullable=True)
    )


def downgrade() -> None:
    op.drop_column('audit_logs', 'entry_hash')
    op.drop_column('audit_logs', 'reason_for_change')
