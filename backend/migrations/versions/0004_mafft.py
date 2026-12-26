"""Add MAFFT to the tools Ribora may run"""

from alembic import op

revision = "0004"
down_revision = "0003"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.execute("INSERT INTO tools (id, name, runs_on) VALUES ('mafft', 'MAFFT', 'server')")


def downgrade() -> None:
    # Workflows that used MAFFT cannot stay without it. Their steps and runs go with them.
    op.execute(
        "DELETE FROM workflows WHERE id IN"
        " (SELECT workflow_id FROM workflow_steps WHERE tool_id = 'mafft')"
    )
    op.execute("DELETE FROM tools WHERE id = 'mafft'")
