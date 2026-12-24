"""create tables"""

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision = "0001"
down_revision = None
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "tools",
        sa.Column("id", sa.Text(), nullable=False),
        sa.Column("name", sa.Text(), nullable=False),
        sa.Column("runs_on", sa.Text(), nullable=False),
        sa.CheckConstraint("runs_on IN ('api', 'server')", name=op.f("ck_tools_runs_on")),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_tools")),
    )
    op.create_table(
        "users",
        sa.Column("id", sa.Uuid(), server_default=sa.text("gen_random_uuid()"), nullable=False),
        sa.Column("email", sa.Text(), nullable=False),
        sa.Column("name", sa.Text(), nullable=False),
        sa.Column("roll_no", sa.Text(), nullable=True),
        sa.Column("password_hash", sa.Text(), nullable=True),
        sa.Column("role", sa.Text(), server_default="student", nullable=False),
        sa.Column("theme", sa.Text(), server_default="dark", nullable=False),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.CheckConstraint("role IN ('student', 'teacher')", name=op.f("ck_users_role")),
        sa.CheckConstraint("theme IN ('dark', 'light')", name=op.f("ck_users_theme")),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_users")),
    )
    op.create_index(
        "uq_users_email_lower", "users", [sa.literal_column("lower(email)")], unique=True
    )
    op.create_table(
        "api_cache",
        sa.Column("key", sa.Text(), nullable=False),
        sa.Column("tool_id", sa.Text(), nullable=False),
        sa.Column("response", postgresql.JSONB(astext_type=sa.Text()), nullable=False),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.Column("expires_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(["tool_id"], ["tools.id"], name=op.f("fk_api_cache_tool_id")),
        sa.PrimaryKeyConstraint("key", name=op.f("pk_api_cache")),
    )
    op.create_index(op.f("ix_api_cache_expires_at"), "api_cache", ["expires_at"], unique=False)
    op.create_table(
        "projects",
        sa.Column("id", sa.Uuid(), server_default=sa.text("gen_random_uuid()"), nullable=False),
        sa.Column("user_id", sa.Uuid(), nullable=False),
        sa.Column("title", sa.Text(), nullable=False),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.ForeignKeyConstraint(
            ["user_id"], ["users.id"], name=op.f("fk_projects_user_id"), ondelete="CASCADE"
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_projects")),
    )
    op.create_index(op.f("ix_projects_user_id"), "projects", ["user_id"], unique=False)
    op.create_table(
        "reports",
        sa.Column("id", sa.Uuid(), server_default=sa.text("gen_random_uuid()"), nullable=False),
        sa.Column("project_id", sa.Uuid(), nullable=False),
        sa.Column("title", sa.Text(), nullable=False),
        sa.Column("body", sa.Text(), server_default="", nullable=False),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.ForeignKeyConstraint(
            ["project_id"], ["projects.id"], name=op.f("fk_reports_project_id"), ondelete="CASCADE"
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_reports")),
        sa.UniqueConstraint("project_id", name=op.f("uq_reports_project_id")),
    )
    op.create_table(
        "sequences",
        sa.Column("id", sa.Uuid(), server_default=sa.text("gen_random_uuid()"), nullable=False),
        sa.Column("project_id", sa.Uuid(), nullable=False),
        sa.Column("name", sa.Text(), nullable=False),
        sa.Column("species", sa.Text(), nullable=True),
        sa.Column("kind", sa.Text(), nullable=False),
        sa.Column("residues", sa.Text(), nullable=False),
        sa.Column("source", sa.Text(), nullable=False),
        sa.Column("accession", sa.Text(), nullable=True),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.CheckConstraint("kind IN ('protein', 'dna', 'rna')", name=op.f("ck_sequences_kind")),
        sa.CheckConstraint("residues <> ''", name=op.f("ck_sequences_residues_not_empty")),
        sa.CheckConstraint(
            "source IN ('uniprot', 'ncbi', 'user')", name=op.f("ck_sequences_source")
        ),
        sa.ForeignKeyConstraint(
            ["project_id"],
            ["projects.id"],
            name=op.f("fk_sequences_project_id"),
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_sequences")),
        sa.UniqueConstraint(
            "project_id",
            "source",
            "accession",
            name=op.f("uq_sequences_project_id_source_accession"),
        ),
    )
    op.create_table(
        "workflows",
        sa.Column("id", sa.Uuid(), server_default=sa.text("gen_random_uuid()"), nullable=False),
        sa.Column("project_id", sa.Uuid(), nullable=False),
        sa.Column("origin", sa.Text(), nullable=False),
        sa.Column("prompt", sa.Text(), nullable=True),
        sa.Column("status", sa.Text(), server_default="draft", nullable=False),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.CheckConstraint(
            "origin IN ('ai', 'user', 'template')", name=op.f("ck_workflows_origin")
        ),
        sa.CheckConstraint(
            "status IN ('draft', 'running', 'done', 'failed')", name=op.f("ck_workflows_status")
        ),
        sa.ForeignKeyConstraint(
            ["project_id"],
            ["projects.id"],
            name=op.f("fk_workflows_project_id"),
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_workflows")),
    )
    op.create_index(op.f("ix_workflows_project_id"), "workflows", ["project_id"], unique=False)
    op.create_table(
        "workflow_steps",
        sa.Column("id", sa.Uuid(), server_default=sa.text("gen_random_uuid()"), nullable=False),
        sa.Column("workflow_id", sa.Uuid(), nullable=False),
        sa.Column("step_no", sa.Integer(), nullable=False),
        sa.Column("tool_id", sa.Text(), nullable=False),
        sa.Column("done_by", sa.Text(), nullable=False),
        sa.Column("input_step_id", sa.Uuid(), nullable=True),
        sa.CheckConstraint("done_by IN ('ai', 'user')", name=op.f("ck_workflow_steps_done_by")),
        sa.CheckConstraint(
            "input_step_id <> id", name=op.f("ck_workflow_steps_input_is_another_step")
        ),
        sa.CheckConstraint("step_no > 0", name=op.f("ck_workflow_steps_step_no_positive")),
        sa.ForeignKeyConstraint(["tool_id"], ["tools.id"], name=op.f("fk_workflow_steps_tool_id")),
        sa.ForeignKeyConstraint(
            ["workflow_id", "input_step_id"],
            ["workflow_steps.workflow_id", "workflow_steps.id"],
            name=op.f("fk_workflow_steps_workflow_id_input_step_id"),
        ),
        sa.ForeignKeyConstraint(
            ["workflow_id"],
            ["workflows.id"],
            name=op.f("fk_workflow_steps_workflow_id"),
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_workflow_steps")),
        sa.UniqueConstraint("workflow_id", "id", name=op.f("uq_workflow_steps_workflow_id_id")),
        sa.UniqueConstraint(
            "workflow_id", "step_no", name=op.f("uq_workflow_steps_workflow_id_step_no")
        ),
    )
    op.create_table(
        "step_runs",
        sa.Column("id", sa.Uuid(), server_default=sa.text("gen_random_uuid()"), nullable=False),
        sa.Column("step_id", sa.Uuid(), nullable=False),
        sa.Column("tool_id", sa.Text(), nullable=False),
        sa.Column("tool_version", sa.Text(), nullable=True),
        sa.Column("run_by", sa.Text(), nullable=False),
        sa.Column("status", sa.Text(), server_default="queued", nullable=False),
        sa.Column(
            "settings",
            postgresql.JSONB(astext_type=sa.Text()),
            server_default=sa.text("'{}'::jsonb"),
            nullable=False,
        ),
        sa.Column(
            "result", postgresql.JSONB(none_as_null=True, astext_type=sa.Text()), nullable=True
        ),
        sa.Column("error", sa.Text(), nullable=True),
        sa.Column("external_job_id", sa.Text(), nullable=True),
        sa.Column("is_selected", sa.Boolean(), server_default=sa.text("false"), nullable=False),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.Column("started_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("finished_at", sa.DateTime(timezone=True), nullable=True),
        sa.CheckConstraint("run_by IN ('ai', 'user')", name=op.f("ck_step_runs_run_by")),
        sa.CheckConstraint(
            "status IN ('queued', 'running', 'done', 'failed')", name=op.f("ck_step_runs_status")
        ),
        sa.ForeignKeyConstraint(
            ["step_id"],
            ["workflow_steps.id"],
            name=op.f("fk_step_runs_step_id"),
            ondelete="CASCADE",
        ),
        sa.ForeignKeyConstraint(["tool_id"], ["tools.id"], name=op.f("fk_step_runs_tool_id")),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_step_runs")),
    )
    op.create_index(op.f("ix_step_runs_step_id"), "step_runs", ["step_id"], unique=False)
    op.create_index(
        "uq_step_runs_selected",
        "step_runs",
        ["step_id"],
        unique=True,
        postgresql_where=sa.text("is_selected"),
    )
    op.create_table(
        "explanations",
        sa.Column("run_id", sa.Uuid(), nullable=False),
        sa.Column("lang", sa.Text(), nullable=False),
        sa.Column("body", sa.Text(), nullable=False),
        sa.CheckConstraint("lang IN ('en', 'ur')", name=op.f("ck_explanations_lang")),
        sa.ForeignKeyConstraint(
            ["run_id"], ["step_runs.id"], name=op.f("fk_explanations_run_id"), ondelete="CASCADE"
        ),
        sa.PrimaryKeyConstraint("run_id", "lang", name=op.f("pk_explanations")),
    )
    op.bulk_insert(
        sa.table("tools", sa.column("id"), sa.column("name"), sa.column("runs_on")),
        [
            {"id": "uniprot", "name": "UniProt", "runs_on": "api"},
            {"id": "blast", "name": "BLAST", "runs_on": "api"},
            {"id": "clustalo", "name": "Clustal Omega", "runs_on": "api"},
            {"id": "fasttree", "name": "FastTree", "runs_on": "server"},
        ],
    )


def downgrade() -> None:
    op.drop_table("explanations")
    op.drop_index(
        "uq_step_runs_selected", table_name="step_runs", postgresql_where=sa.text("is_selected")
    )
    op.drop_index(op.f("ix_step_runs_step_id"), table_name="step_runs")
    op.drop_table("step_runs")
    op.drop_table("workflow_steps")
    op.drop_index(op.f("ix_workflows_project_id"), table_name="workflows")
    op.drop_table("workflows")
    op.drop_table("sequences")
    op.drop_table("reports")
    op.drop_index(op.f("ix_projects_user_id"), table_name="projects")
    op.drop_table("projects")
    op.drop_index(op.f("ix_api_cache_expires_at"), table_name="api_cache")
    op.drop_table("api_cache")
    op.drop_index("uq_users_email_lower", table_name="users")
    op.drop_table("users")
    op.drop_table("tools")
