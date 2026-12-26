"""People log in with an email and a password"""

import sqlalchemy as sa
from alembic import op

revision = "0009"
down_revision = "0008"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column(
        "users", sa.Column("wrong_passwords", sa.Integer(), server_default="0", nullable=False)
    )
    op.add_column("users", sa.Column("last_wrong_at", sa.DateTime(timezone=True)))
    op.create_table(
        "logins",
        sa.Column("token_hash", sa.Text(), nullable=False),
        sa.Column("user_id", sa.Uuid(), nullable=False),
        sa.Column(
            "created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False
        ),
        sa.Column("expires_at", sa.DateTime(timezone=True), nullable=False),
        sa.PrimaryKeyConstraint("token_hash", name=op.f("pk_logins")),
        sa.ForeignKeyConstraint(
            ["user_id"], ["users.id"], name=op.f("fk_logins_user_id"), ondelete="CASCADE"
        ),
    )
    op.create_index(op.f("ix_logins_user_id"), "logins", ["user_id"])
    op.create_index(op.f("ix_logins_expires_at"), "logins", ["expires_at"])

    # Whose question it was, for a limit per person.
    op.add_column("ai_calls", sa.Column("user_id", sa.Uuid()))
    op.create_foreign_key(
        op.f("fk_ai_calls_user_id"), "ai_calls", "users", ["user_id"], ["id"], ondelete="SET NULL"
    )
    op.execute("""
        UPDATE ai_calls SET user_id = projects.user_id
        FROM step_runs
        JOIN workflow_steps ON workflow_steps.id = step_runs.step_id
        JOIN workflows ON workflows.id = workflow_steps.workflow_id
        JOIN projects ON projects.id = workflows.project_id
        WHERE step_runs.id = ai_calls.run_id
    """)
    op.drop_column("ai_calls", "run_id")


def downgrade() -> None:
    op.add_column("ai_calls", sa.Column("run_id", sa.Uuid()))
    op.create_foreign_key(
        op.f("fk_ai_calls_run_id"), "ai_calls", "step_runs", ["run_id"], ["id"], ondelete="SET NULL"
    )
    op.drop_column("ai_calls", "user_id")
    op.drop_table("logins")
    op.drop_column("users", "last_wrong_at")
    op.drop_column("users", "wrong_passwords")
