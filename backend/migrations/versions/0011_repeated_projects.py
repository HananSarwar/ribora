"""A project can repeat another one, to compare the results of both."""

import sqlalchemy as sa
from alembic import op

revision = "0011"
down_revision = "0010"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("projects", sa.Column("repeats_id", sa.Uuid()))
    op.create_foreign_key(
        op.f("fk_projects_repeats_id_projects"),
        "projects",
        "projects",
        ["repeats_id"],
        ["id"],
        ondelete="SET NULL",
    )
    op.create_index(op.f("ix_projects_repeats_id"), "projects", ["repeats_id"])


def downgrade() -> None:
    op.drop_index(op.f("ix_projects_repeats_id"), table_name="projects")
    op.drop_constraint(op.f("fk_projects_repeats_id_projects"), "projects", type_="foreignkey")
    op.drop_column("projects", "repeats_id")
