"""Workflows waiting for a worker, kept in PostgreSQL.

A worker claims a workflow for a short time and keeps renewing the claim while it
works. If the worker dies, the claim runs out and another worker continues with
the first step that is not finished.
"""

import uuid
from collections.abc import Callable
from dataclasses import dataclass
from datetime import timedelta
from typing import Any, Literal

from sqlalchemy import and_, func, or_, select, update
from sqlalchemy.orm import Session

from app.models import Project, StepRun, Workflow, WorkflowStep
from app.tools.errors import InvalidInput, NotFound, ToolUnavailable

# The tool that makes the plan. After it, a workflow waits for the user to approve.
PLANNER = "planner"

# Waiting for the AI takes long but no computing power, so a worker can wait for many answers
# at once. The biology tools need a processor core each. That is why they queue separately.
Lane = Literal["tools", "ai"]

CLAIM_LASTS = timedelta(seconds=60)
# A workflow that keeps killing its worker must not come back forever.
MAX_ATTEMPTS = 3
# With more waiting than this, it is kinder to ask people to come back later.
MAX_WAITING = 2000
# Nobody can fill the queue alone.
MAX_WAITING_PER_PERSON = 20


class ClaimLost(Exception):
    """The user stopped or deleted the workflow, or another worker took over."""


@dataclass(frozen=True)
class Job:
    workflow_id: uuid.UUID
    project_id: uuid.UUID
    claim_id: uuid.UUID
    attempts: int


@dataclass(frozen=True)
class Step:
    run_id: uuid.UUID
    tool_id: str
    settings: dict[str, Any]
    # The result of the step before, if this one builds on it.
    input: dict[str, Any] | None


@dataclass(frozen=True)
class PlannedStep:
    tool_id: str
    settings: dict[str, Any]


# --- For the API ---


def add(
    session: Session,
    project_id: uuid.UUID,
    steps: list[PlannedStep],
    origin: Literal["user", "ai"] = "user",
    prompt: str | None = None,
) -> None:
    """Put a new workflow in the queue. Each step works on the result of the one before."""
    workflow = Workflow(project_id=project_id, origin=origin, prompt=prompt)
    session.add(workflow)
    session.flush()
    append(session, workflow, steps)


def append(session: Session, workflow: Workflow, steps: list[PlannedStep]) -> None:
    """Add steps to a workflow and queue it. Commits."""
    lane = _lane(steps[0].tool_id)
    _check_space(session, workflow.project_id, lane)
    steps_before = session.scalar(
        select(func.count())
        .select_from(WorkflowStep)
        .where(WorkflowStep.workflow_id == workflow.id)
    )
    previous_id = None
    for number, planned in enumerate(steps, start=steps_before + 1):
        step = WorkflowStep(
            workflow_id=workflow.id,
            step_no=number,
            tool_id=planned.tool_id,
            done_by=workflow.origin,
            input_step_id=previous_id,
        )
        session.add(step)
        session.flush()
        previous_id = step.id
        session.add(
            StepRun(
                step_id=step.id,
                tool_id=planned.tool_id,
                run_by=workflow.origin,
                settings=planned.settings,
                is_selected=True,
            )
        )
    workflow.lane = lane
    workflow.status = "queued"
    workflow.queued_at = func.clock_timestamp()
    workflow.attempts = 0
    session.commit()


def _check_space(session: Session, project_id: uuid.UUID, lane: Lane) -> None:
    user_id = session.get_one(Project, project_id).user_id
    waiting, own_waiting = session.execute(
        select(func.count(), func.count().filter(Project.user_id == user_id))
        .select_from(Workflow)
        .join(Project, Workflow.project_id == Project.id)
        .where(Workflow.status == "queued", Workflow.lane == lane)
    ).one()
    if own_waiting >= MAX_WAITING_PER_PERSON:
        raise ToolUnavailable(
            f"You have {MAX_WAITING_PER_PERSON} tasks waiting already. Please let them finish first."
        )
    if waiting >= MAX_WAITING:
        raise ToolUnavailable("Ribora is very busy right now. Please try again in a few minutes.")


def _lane(tool_id: str) -> Lane:
    return "ai" if tool_id == PLANNER else "tools"


def newest(session: Session, project_id: uuid.UUID, lock: bool = False) -> Workflow | None:
    find = (
        select(Workflow)
        .where(Workflow.project_id == project_id)
        .order_by(Workflow.created_at.desc())
        .limit(1)
    )
    return session.scalar(find.with_for_update() if lock else find)


def selected_runs(session: Session, workflow_id: uuid.UUID) -> list[StepRun]:
    """The run that counts for each step, in the order of the steps."""
    return list(
        session.scalars(
            select(StepRun)
            .join(WorkflowStep, StepRun.step_id == WorkflowStep.id)
            .where(WorkflowStep.workflow_id == workflow_id, StepRun.is_selected)
            .order_by(WorkflowStep.step_no)
        )
    )


def count_ahead(session: Session, workflow: Workflow) -> int:
    """How many workflows start before this one."""
    if workflow.status != "queued":
        return 0
    return session.scalar(
        select(func.count())
        .select_from(Workflow)
        .where(
            Workflow.status == "queued",
            Workflow.lane == workflow.lane,
            Workflow.queued_at < workflow.queued_at,
        )
    )


def stop(session: Session, project_id: uuid.UUID) -> None:
    workflow = _newest_or_404(session, project_id)
    if workflow.status in ("queued", "running"):
        workflow.status = "stopped"
        for run in selected_runs(session, workflow.id):
            if run.status == "running":
                run.status = "queued"
    session.commit()


def retry(session: Session, project_id: uuid.UUID) -> None:
    """Continue a failed or stopped workflow. Finished steps keep their results."""
    workflow = _newest_or_404(session, project_id)
    if workflow.status not in ("failed", "stopped"):
        raise InvalidInput("Only something that failed or was stopped can run again.")
    workflow.status = "queued"
    workflow.queued_at = func.clock_timestamp()
    workflow.attempts = 0
    for run in selected_runs(session, workflow.id):
        if run.status == "failed":
            run.status = "queued"
            run.error = None
    session.commit()


def _newest_or_404(session: Session, project_id: uuid.UUID) -> Workflow:
    workflow = newest(session, project_id, lock=True)
    if workflow is None:
        raise NotFound("This project has nothing to run.")
    return workflow


# --- For the worker ---


def claim(session: Session, lane: Lane) -> Job | None:
    """Take the workflow that has waited longest, if there is one."""
    now = func.clock_timestamp()
    # Two workers never get the same row, and never wait for each other.
    waiting_longest = (
        select(Workflow.id)
        .where(
            Workflow.lane == lane,
            or_(
                Workflow.status == "queued",
                and_(Workflow.status == "running", Workflow.claimed_until < now),
            ),
        )
        .order_by(Workflow.queued_at)
        .limit(1)
        .with_for_update(skip_locked=True)
        .scalar_subquery()
    )
    row = session.execute(
        update(Workflow)
        .where(Workflow.id == waiting_longest)
        .values(
            status="running",
            claim_id=func.gen_random_uuid(),
            claimed_until=now + CLAIM_LASTS,
            attempts=Workflow.attempts + 1,
        )
        .returning(Workflow.id, Workflow.project_id, Workflow.claim_id, Workflow.attempts)
        .execution_options(synchronize_session=False)
    ).one_or_none()
    session.commit()
    return Job(*row) if row else None


def renew(session: Session, job: Job) -> None:
    session.execute(
        update(Workflow)
        .where(Workflow.id == job.workflow_id, Workflow.claim_id == job.claim_id)
        .values(claimed_until=func.clock_timestamp() + CLAIM_LASTS)
        .execution_options(synchronize_session=False)
    )
    session.commit()


def start_next_step(session: Session, job: Job) -> Step | None:
    """The first unfinished step. Without one, the workflow is done or waits for the user."""
    workflow = _hold(session, job)
    runs = selected_runs(session, workflow.id)
    run = next((run for run in runs if run.status != "done"), None)
    if run is None:
        workflow.status = "draft" if runs[-1].tool_id == PLANNER else "done"
        session.commit()
        return None
    run.status = "running"
    run.started_at = func.clock_timestamp()
    input_step_id = session.get_one(WorkflowStep, run.step_id).input_step_id
    input_result = next((other.result for other in runs if other.step_id == input_step_id), None)
    step = Step(run.id, run.tool_id, run.settings, input_result)
    session.commit()
    return step


def finish_step(
    session: Session, job: Job, step: Step, result: dict[str, Any], tool_version: str | None
) -> None:
    def save(workflow: Workflow, run: StepRun) -> None:
        run.status = "done"
        run.result = result
        run.tool_version = tool_version

    _save(session, job, step, save)


def fail_step(session: Session, job: Job, step: Step, message: str) -> None:
    def save(workflow: Workflow, run: StepRun) -> None:
        workflow.status = "failed"
        run.status = "failed"
        run.error = message

    _save(session, job, step, save)


def _save(
    session: Session, job: Job, step: Step, change: Callable[[Workflow, StepRun], None]
) -> None:
    workflow = _hold(session, job)
    run = session.get_one(StepRun, step.run_id)
    change(workflow, run)
    run.finished_at = func.clock_timestamp()
    session.commit()


def check_claim(session: Session, job: Job) -> None:
    """Raises ClaimLost if the workflow is not ours any more."""
    _hold(session, job)
    session.rollback()


def _hold(session: Session, job: Job) -> Workflow:
    """Lock the workflow, so that nobody can stop or claim it before the next commit."""
    workflow = session.scalar(
        select(Workflow)
        .where(
            Workflow.id == job.workflow_id,
            Workflow.claim_id == job.claim_id,
            Workflow.status == "running",
        )
        .with_for_update()
        .execution_options(populate_existing=True)
    )
    if workflow is None:
        session.rollback()
        raise ClaimLost
    return workflow
