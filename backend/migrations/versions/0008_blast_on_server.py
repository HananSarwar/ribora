"""BLAST runs on our server, not through an API"""

from alembic import op

revision = "0008"
down_revision = "0007"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.execute("UPDATE tools SET runs_on = 'server' WHERE id = 'blast'")
    # Plans used to say only whether they were possible.
    op.execute("""
        UPDATE step_runs SET result = result - 'possible' || jsonb_build_object(
            'task', CASE WHEN (result->>'possible')::boolean THEN 'compare' ELSE 'cannot' END,
            'sequence', NULL
        )
        WHERE tool_id = 'planner' AND result ? 'possible'
    """)


def downgrade() -> None:
    op.execute("UPDATE tools SET runs_on = 'api' WHERE id = 'blast'")
    op.execute("""
        UPDATE step_runs SET result = result - 'task' - 'sequence'
            || jsonb_build_object('possible', result->>'task' = 'compare')
        WHERE tool_id = 'planner' AND result ? 'task'
    """)
