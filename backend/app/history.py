"""Everything a user and the AI have run, newest first."""

import uuid
from typing import Any, Literal

from sqlalchemy import func, select, tuple_
from sqlalchemy.orm import Session

from app.models import Project, StepRun, Workflow, WorkflowStep

Show = Literal["all", "ai", "user", "failed"]

# Lists in the results of the tools: sequences, aligned rows and matches.
COUNTED = ("sequence_ids", "rows", "hits")


def list_page(
    session: Session, user_id: uuid.UUID, show: Show, limit: int, after: uuid.UUID | None
) -> list[dict[str, Any]]:
    """Finished and failed steps. `after` is the last one of the page before."""
    # Counted by the database, because results can be long and the list needs only their size.
    count = func.coalesce(*(func.jsonb_array_length(StepRun.result[key]) for key in COUNTED))
    age = tuple_(StepRun.finished_at, StepRun.id)
    find = (
        select(
            StepRun.id,
            StepRun.tool_id,
            StepRun.tool_version,
            StepRun.run_by,
            StepRun.status,
            StepRun.settings,
            StepRun.error,
            StepRun.finished_at,
            count.label("count"),
            Project.id.label("project_id"),
            Project.title.label("project_title"),
        )
        .join(WorkflowStep, StepRun.step_id == WorkflowStep.id)
        .join(Workflow, WorkflowStep.workflow_id == Workflow.id)
        .join(Project, Workflow.project_id == Project.id)
        .where(Project.user_id == user_id, StepRun.status.in_(("done", "failed")))
    )
    if show == "failed":
        find = find.where(StepRun.status == "failed")
    elif show != "all":
        find = find.where(StepRun.run_by == show)
    if after is not None:
        last = select(StepRun.finished_at, StepRun.id).where(StepRun.id == after)
        find = find.where(age < last.scalar_subquery())
    rows = session.execute(
        find.order_by(StepRun.finished_at.desc(), StepRun.id.desc()).limit(limit)
    ).mappings()
    return [
        {
            **row,
            "question": row["settings"].get("question"),
            "order": row["settings"].get("order"),
            "is_facts": "facts" in row["settings"],
        }
        for row in rows
    ]
