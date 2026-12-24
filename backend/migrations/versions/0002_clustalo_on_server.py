"""Clustal Omega runs on our server, not through an API"""

from alembic import op

revision = "0002"
down_revision = "0001"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.execute("UPDATE tools SET runs_on = 'server' WHERE id = 'clustalo'")


def downgrade() -> None:
    op.execute("UPDATE tools SET runs_on = 'api' WHERE id = 'clustalo'")
