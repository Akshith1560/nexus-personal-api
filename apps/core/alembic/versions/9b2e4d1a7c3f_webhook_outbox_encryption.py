"""webhook outbox encryption and delivery diagnostics

Revision ID: 9b2e4d1a7c3f
Revises: 60652fff7a1c
Create Date: 2026-12-25 16:00:00.000000

"""

from collections.abc import Sequence

import sqlalchemy as sa

from alembic import op

# revision identifiers, used by Alembic.
revision: str = "9b2e4d1a7c3f"
down_revision: str | Sequence[str] | None = "60652fff7a1c"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    """Add encrypted HMAC secret storage and delivery error diagnostics."""
    with op.batch_alter_table("webhooks") as batch_op:
        batch_op.add_column(sa.Column("secret_ciphertext", sa.String(), nullable=True))
    with op.batch_alter_table("webhook_deliveries") as batch_op:
        batch_op.add_column(sa.Column("last_error", sa.String(), nullable=True))


def downgrade() -> None:
    """Remove encrypted HMAC secret storage and delivery error diagnostics."""
    with op.batch_alter_table("webhook_deliveries") as batch_op:
        batch_op.drop_column("last_error")
    with op.batch_alter_table("webhooks") as batch_op:
        batch_op.drop_column("secret_ciphertext")
