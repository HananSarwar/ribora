"""The list of a user's projects."""

import uuid
from typing import Any

from sqlalchemy import func, select, tuple_
from sqlalchemy.dialects.postgresql import distinct_on
from sqlalchemy.orm import Session

from app import queue
from app.models import Project, StepRun, Workflow, WorkflowStep


def list_page(
    session: Session, user_id: uuid.UUID, limit: int, after: uuid.UUID | None
) -> list[dict[str, Any]]:
    """The newest projects, or those after a given one, each with how far it is."""
    find = select(Project).where(Project.user_id == user_id)
    if after is not None:
        last = select(Project.created_at, Project.id).where(Project.id == after)
        find = find.where(tuple_(Project.created_at, Project.id) < last.scalar_subquery())
    projects = session.scalars(
        find.order_by(Project.created_at.desc(), Project.id.desc()).limit(limit)
    ).all()

    # The newest workflow of each project, in one query for the whole page.
    workflows = {
        workflow.project_id: workflow
        for workflow in session.scalars(
            select(Workflow)
            .ext(distinct_on(Workflow.project_id))
            .where(Workflow.project_id.in_([project.id for project in projects]))
            .order_by(Workflow.project_id, Workflow.created_at.desc())
        )
    }
    steps = dict(
        session.execute(
            select(WorkflowStep.workflow_id, func.count())
            .join(StepRun, StepRun.step_id == WorkflowStep.id)
            .where(
                WorkflowStep.workflow_id.in_([workflow.id for workflow in workflows.values()]),
                WorkflowStep.tool_id != queue.PLANNER,
                StepRun.is_selected,
            )
            .group_by(WorkflowStep.workflow_id)
        ).all()
    )
    return [_summarise(project, workflows.get(project.id), steps) for project in projects]


def _summarise(
    project: Project, workflow: Workflow | None, steps: dict[uuid.UUID, int]
) -> dict[str, Any]:
    count = steps.get(workflow.id, 0) if workflow else 0
    return {
        "id": project.id,
        "title": project.title,
        "created_at": project.created_at,
        "made_by": workflow.origin if workflow else None,
        "status": workflow.status if workflow else None,
        "planning": workflow is not None and workflow.origin == "ai" and count == 0,
        "steps": count,
    }


def find_repetition(session: Session, project_id: uuid.UUID) -> uuid.UUID | None:
    """The newest project in which the user did the same task again."""
    return session.scalar(
        select(Project.id)
        .where(Project.repeats_id == project_id)
        .order_by(Project.created_at.desc(), Project.id.desc())
        .limit(1)
    )
