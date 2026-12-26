"""Workflows can wait in a queue for a worker"""

import sqlalchemy as sa
from alembic import op

revision = "0005"
down_revision = "0004"
branch_labels = None
depends_on = None

OLD_STATUSES = "status IN ('draft', 'running', 'done', 'failed')"
NEW_STATUSES = "status IN ('draft', 'queued', 'running', 'done', 'failed', 'stopped')"


def upgrade() -> None:
    op.drop_constraint(op.f("ck_workflows_status"), "workflows")
    op.create_check_constraint(op.f("ck_workflows_status"), "workflows", NEW_STATUSES)
    op.add_column("workflows", sa.Column("queued_at", sa.DateTime(timezone=True)))
    op.add_column("workflows", sa.Column("claim_id", sa.Uuid()))
    op.add_column("workflows", sa.Column("claimed_until", sa.DateTime(timezone=True)))
    op.add_column(
        "workflows", sa.Column("attempts", sa.Integer(), server_default="0", nullable=False)
    )
    op.create_index(
        "ix_workflows_unfinished",
        "workflows",
        ["queued_at"],
        postgresql_where=sa.text("status IN ('queued', 'running')"),
    )
    # The same, but sorted, so that the newest projects of a user are found at once.
    op.drop_index("ix_projects_user_id", "projects")
    op.create_index("ix_projects_user_id_created_at", "projects", ["user_id", "created_at", "id"])


def downgrade() -> None:
    op.drop_index("ix_projects_user_id_created_at", "projects")
    op.create_index("ix_projects_user_id", "projects", ["user_id"])
    op.drop_index("ix_workflows_unfinished", "workflows")
    op.execute("UPDATE workflows SET status = 'failed' WHERE status IN ('queued', 'stopped')")
    for column in ("attempts", "claimed_until", "claim_id", "queued_at"):
        op.drop_column("workflows", column)
    op.drop_constraint(op.f("ck_workflows_status"), "workflows")
    op.create_check_constraint(op.f("ck_workflows_status"), "workflows", OLD_STATUSES)
