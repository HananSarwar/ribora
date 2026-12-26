"""The AI can plan a workflow, and the user approves it"""

import sqlalchemy as sa
from alembic import op

revision = "0006"
down_revision = "0005"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.execute("INSERT INTO tools (id, name, runs_on) VALUES ('planner', 'Claude', 'api')")
    op.add_column("workflows", sa.Column("lane", sa.Text(), server_default="tools", nullable=False))
    op.create_check_constraint(op.f("ck_workflows_lane"), "workflows", "lane IN ('tools', 'ai')")
    op.drop_index("ix_workflows_unfinished", "workflows")
    op.create_index(
        "ix_workflows_unfinished",
        "workflows",
        ["lane", "queued_at"],
        postgresql_where=sa.text("status IN ('queued', 'running')"),
    )
    op.create_table(
        "ai_calls",
        sa.Column("id", sa.Uuid(), server_default=sa.func.gen_random_uuid(), nullable=False),
        sa.Column("run_id", sa.Uuid(), nullable=True),
        sa.Column("input_tokens", sa.Integer(), nullable=True),
        sa.Column("output_tokens", sa.Integer(), nullable=True),
        sa.Column(
            "created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_ai_calls")),
        sa.ForeignKeyConstraint(
            ["run_id"], ["step_runs.id"], name=op.f("fk_ai_calls_run_id"), ondelete="SET NULL"
        ),
    )
    op.create_index(op.f("ix_ai_calls_created_at"), "ai_calls", ["created_at"])


def downgrade() -> None:
    op.drop_table("ai_calls")
    op.execute(
        "DELETE FROM workflows WHERE id IN"
        " (SELECT workflow_id FROM workflow_steps WHERE tool_id = 'planner')"
    )
    op.execute("DELETE FROM tools WHERE id = 'planner'")
    op.drop_index("ix_workflows_unfinished", "workflows")
    op.drop_column("workflows", "lane")
    op.create_index(
        "ix_workflows_unfinished",
        "workflows",
        ["queued_at"],
        postgresql_where=sa.text("status IN ('queued', 'running')"),
    )
