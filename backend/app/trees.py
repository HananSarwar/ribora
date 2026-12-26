"""Drawing a family tree from an alignment."""

import uuid
from datetime import UTC, datetime

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.alignments import ALIGNERS
from app.models import StepRun, Workflow, WorkflowStep
from app.tools import fasttree
from app.tools.errors import InvalidInput, NotFound


def draw(session: Session, project_id: uuid.UUID, alignment_run_id: uuid.UUID) -> StepRun:
    """Add a tree step after the alignment. Returns the saved tree if there is one."""
    alignment = session.scalar(
        select(StepRun)
        .join(WorkflowStep, StepRun.step_id == WorkflowStep.id)
        .join(Workflow, WorkflowStep.workflow_id == Workflow.id)
        .where(StepRun.id == alignment_run_id, Workflow.project_id == project_id)
        # Two requests at once must not both add the step.
        .with_for_update(of=Workflow)
    )
    if alignment is None:
        raise NotFound("Alignment not found")
    if alignment.tool_id not in ALIGNERS or alignment.status != "done":
        raise InvalidInput("A tree needs a finished alignment.")

    saved = session.scalar(
        select(StepRun)
        .join(WorkflowStep, StepRun.step_id == WorkflowStep.id)
        .where(
            WorkflowStep.input_step_id == alignment.step_id,
            StepRun.tool_id == "fasttree",
            StepRun.is_selected,
        )
    )
    if saved is not None:
        return saved

    rows = alignment.result["rows"]
    # The first alignments were saved without a kind. They were all proteins.
    kind = alignment.settings.get("kind", "protein")
    started_at = datetime.now(UTC)
    newick = fasttree.draw(kind, [row["aligned"] for row in rows])
    finished_at = datetime.now(UTC)

    alignment_step = session.get_one(WorkflowStep, alignment.step_id)
    step = WorkflowStep(
        workflow_id=alignment_step.workflow_id,
        step_no=alignment_step.step_no + 1,
        tool_id="fasttree",
        done_by="user",
        input_step_id=alignment_step.id,
    )
    session.add(step)
    session.flush()
    run = StepRun(
        step_id=step.id,
        tool_id="fasttree",
        tool_version=fasttree.version(),
        run_by="user",
        status="done",
        settings={"alignment_run_id": str(alignment.id), "kind": kind},
        result={
            "newick": newick,
            # Leaf 0 in the tree is the first entry here, leaf 1 the second, and so on.
            "leaves": [
                {key: row[key] for key in ("sequence_id", "name", "species", "accession")}
                for row in rows
            ],
        },
        is_selected=True,
        started_at=started_at,
        finished_at=finished_at,
    )
    session.add(run)
    session.commit()
    return run
