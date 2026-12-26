"""Reports keep what the user changed. The table was not used before."""

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision = "0010"
down_revision = "0009"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.drop_column("reports", "title")
    op.drop_column("reports", "body")
    op.add_column("reports", sa.Column("changes", postgresql.JSONB(), nullable=False))
    op.add_column(
        "reports",
        sa.Column(
            "updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False
        ),
    )


def downgrade() -> None:
    op.drop_column("reports", "updated_at")
    op.drop_column("reports", "changes")
    op.add_column("reports", sa.Column("title", sa.Text(), server_default="Report", nullable=False))
    op.alter_column("reports", "title", server_default=None)
    op.add_column("reports", sa.Column("body", sa.Text(), server_default="", nullable=False))
