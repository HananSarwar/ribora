"""Gemini makes the plans"""

from alembic import op

revision = "0007"
down_revision = "0006"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.execute("UPDATE tools SET name = 'Gemini' WHERE id = 'planner'")


def downgrade() -> None:
    op.execute("UPDATE tools SET name = 'Claude' WHERE id = 'planner'")
