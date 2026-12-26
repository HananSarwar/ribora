"""Database tables. After changing them, add a migration (see README)."""

import uuid
from datetime import datetime
from typing import Any, ClassVar

from sqlalchemy import (
    CheckConstraint,
    DateTime,
    ForeignKey,
    ForeignKeyConstraint,
    Index,
    MetaData,
    Text,
    UniqueConstraint,
    func,
    text,
)
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column


class Base(DeclarativeBase):
    metadata = MetaData(
        naming_convention={
            "ix": "ix_%(table_name)s_%(column_0_N_name)s",
            "uq": "uq_%(table_name)s_%(column_0_N_name)s",
            "ck": "ck_%(table_name)s_%(constraint_name)s",
            "fk": "fk_%(table_name)s_%(column_0_N_name)s",
            "pk": "pk_%(table_name)s",
        }
    )
    type_annotation_map: ClassVar = {
        str: Text,
        datetime: DateTime(timezone=True),
        dict[str, Any]: JSONB,
        list[dict[str, Any]]: JSONB,
    }


def uuid_pk() -> Mapped[uuid.UUID]:
    return mapped_column(primary_key=True, server_default=func.gen_random_uuid())


def created_now() -> Mapped[datetime]:
    return mapped_column(server_default=func.now())


def one_of(column: str, *values: str) -> CheckConstraint:
    allowed = ", ".join(f"'{value}'" for value in values)
    return CheckConstraint(f"{column} IN ({allowed})", name=column)


class User(Base):
    __tablename__ = "users"
    __table_args__ = (
        one_of("role", "student", "teacher"),
        one_of("theme", "dark", "light"),
        # Ali@x.com and ali@x.com are the same person.
        Index("uq_users_email_lower", text("lower(email)"), unique=True),
    )

    id: Mapped[uuid.UUID] = uuid_pk()
    email: Mapped[str]
    name: Mapped[str]
    roll_no: Mapped[str | None]
    password_hash: Mapped[str | None]
    # In a row, to slow down guessing.
    wrong_passwords: Mapped[int] = mapped_column(server_default="0")
    last_wrong_at: Mapped[datetime | None]
    role: Mapped[str] = mapped_column(server_default="student")
    theme: Mapped[str] = mapped_column(server_default="dark")
    created_at: Mapped[datetime] = created_now()


class Login(Base):
    """One browser in which a user is logged in."""

    __tablename__ = "logins"

    token_hash: Mapped[str] = mapped_column(primary_key=True)
    user_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), index=True
    )
    created_at: Mapped[datetime] = created_now()
    expires_at: Mapped[datetime] = mapped_column(index=True)


class Project(Base):
    __tablename__ = "projects"
    __table_args__ = (Index("ix_projects_user_id_created_at", "user_id", "created_at", "id"),)

    id: Mapped[uuid.UUID] = uuid_pk()
    user_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"))
    title: Mapped[str]
    # The first run, if the user did the same task again to compare the results.
    repeats_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("projects.id", ondelete="SET NULL"), index=True
    )
    created_at: Mapped[datetime] = created_now()


class Sequence(Base):
    __tablename__ = "sequences"
    __table_args__ = (
        one_of("kind", "protein", "dna", "rna"),
        one_of("source", "uniprot", "ncbi", "user"),
        CheckConstraint("residues <> ''", name="residues_not_empty"),
        # Fetching the same entry twice must not store it twice.
        UniqueConstraint("project_id", "source", "accession"),
    )

    id: Mapped[uuid.UUID] = uuid_pk()
    project_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("projects.id", ondelete="CASCADE"))
    name: Mapped[str]
    species: Mapped[str | None]
    kind: Mapped[str]
    residues: Mapped[str]
    source: Mapped[str]
    accession: Mapped[str | None]
    # Pieces of the finished protein: [{"name", "start", "end"}], counting from 1.
    parts: Mapped[list[dict[str, Any]]] = mapped_column(server_default=text("'[]'::jsonb"))
    created_at: Mapped[datetime] = created_now()


class Tool(Base):
    """A tool Ribora may run. AI plans can only use tools listed here."""

    __tablename__ = "tools"
    __table_args__ = (one_of("runs_on", "api", "server"),)

    id: Mapped[str] = mapped_column(primary_key=True)
    name: Mapped[str]
    runs_on: Mapped[str]


class Workflow(Base):
    """The plan for one question."""

    __tablename__ = "workflows"
    __table_args__ = (
        one_of("origin", "ai", "user", "template"),
        one_of("status", "draft", "queued", "running", "done", "failed", "stopped"),
        one_of("lane", "tools", "ai"),
        Index(
            "ix_workflows_unfinished",
            "lane",
            "queued_at",
            postgresql_where=text("status IN ('queued', 'running')"),
        ),
    )

    id: Mapped[uuid.UUID] = uuid_pk()
    project_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("projects.id", ondelete="CASCADE"), index=True
    )
    origin: Mapped[str]
    prompt: Mapped[str | None]
    status: Mapped[str] = mapped_column(server_default="draft")
    # The next five belong to the queue, see app/queue.py.
    lane: Mapped[str] = mapped_column(server_default="tools")
    queued_at: Mapped[datetime | None]
    claim_id: Mapped[uuid.UUID | None]
    claimed_until: Mapped[datetime | None]
    attempts: Mapped[int] = mapped_column(server_default="0")
    created_at: Mapped[datetime] = created_now()


class WorkflowStep(Base):
    """One planned step. Running it creates a StepRun."""

    __tablename__ = "workflow_steps"
    __table_args__ = (
        one_of("done_by", "ai", "user"),
        CheckConstraint("step_no > 0", name="step_no_positive"),
        CheckConstraint("input_step_id <> id", name="input_is_another_step"),
        UniqueConstraint("workflow_id", "step_no"),
        # Target of the foreign key below, which keeps the input step in the same workflow.
        UniqueConstraint("workflow_id", "id"),
        ForeignKeyConstraint(
            ["workflow_id", "input_step_id"], ["workflow_steps.workflow_id", "workflow_steps.id"]
        ),
    )

    id: Mapped[uuid.UUID] = uuid_pk()
    workflow_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("workflows.id", ondelete="CASCADE"))
    step_no: Mapped[int]
    tool_id: Mapped[str] = mapped_column(ForeignKey("tools.id"))
    done_by: Mapped[str]
    input_step_id: Mapped[uuid.UUID | None]


class StepRun(Base):
    """One attempt at a step, by the AI or by the user. Both are kept for comparison."""

    __tablename__ = "step_runs"
    __table_args__ = (
        one_of("run_by", "ai", "user"),
        one_of("status", "queued", "running", "done", "failed"),
        # At most one run per step feeds the next step.
        Index(
            "uq_step_runs_selected", "step_id", unique=True, postgresql_where=text("is_selected")
        ),
    )

    id: Mapped[uuid.UUID] = uuid_pk()
    step_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("workflow_steps.id", ondelete="CASCADE"), index=True
    )
    # Can differ from the planned tool, for example MAFFT in place of Clustal Omega.
    tool_id: Mapped[str] = mapped_column(ForeignKey("tools.id"))
    tool_version: Mapped[str | None]
    run_by: Mapped[str]
    status: Mapped[str] = mapped_column(server_default="queued")
    settings: Mapped[dict[str, Any]] = mapped_column(server_default=text("'{}'::jsonb"))
    result: Mapped[dict[str, Any] | None] = mapped_column(JSONB(none_as_null=True))
    error: Mapped[str | None]
    # Job number at BLAST or Clustal Omega, so a restarted server can collect the result.
    external_job_id: Mapped[str | None]
    is_selected: Mapped[bool] = mapped_column(server_default=text("false"))
    created_at: Mapped[datetime] = created_now()
    started_at: Mapped[datetime | None]
    finished_at: Mapped[datetime | None]


class AiCall(Base):
    """One request to the AI, to keep an eye on limits and costs."""

    __tablename__ = "ai_calls"

    id: Mapped[uuid.UUID] = uuid_pk()
    # The call still counts when the account is deleted.
    user_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"))
    # Missing when the call failed.
    input_tokens: Mapped[int | None]
    output_tokens: Mapped[int | None]
    created_at: Mapped[datetime] = mapped_column(server_default=func.now(), index=True)


class Explanation(Base):
    __tablename__ = "explanations"
    __table_args__ = (one_of("lang", "en", "ur"),)

    run_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("step_runs.id", ondelete="CASCADE"), primary_key=True
    )
    lang: Mapped[str] = mapped_column(primary_key=True)
    body: Mapped[str]


class Report(Base):
    """What the user changed in the draft that the website writes from the results."""

    __tablename__ = "reports"

    id: Mapped[uuid.UUID] = uuid_pk()
    project_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("projects.id", ondelete="CASCADE"), unique=True
    )
    changes: Mapped[dict[str, Any]]
    created_at: Mapped[datetime] = created_now()
    updated_at: Mapped[datetime] = created_now()


class ApiCache(Base):
    """Saved answers from outside tools, so the same search is not sent twice."""

    __tablename__ = "api_cache"

    key: Mapped[str] = mapped_column(primary_key=True)
    tool_id: Mapped[str] = mapped_column(ForeignKey("tools.id"))
    response: Mapped[dict[str, Any]]
    created_at: Mapped[datetime] = created_now()
    expires_at: Mapped[datetime] = mapped_column(index=True)
