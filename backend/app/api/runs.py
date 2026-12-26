import uuid
from datetime import datetime
from typing import Any

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, ConfigDict
from sqlalchemy import select

from app import alignments, trees
from app.api.deps import CurrentProject, SessionDep
from app.api.projects import ProjectOut
from app.models import StepRun, Workflow, WorkflowStep

router = APIRouter(prefix="/projects/{project_id}", tags=["runs"])


class AlignmentIn(BaseModel):
    sequence_ids: list[uuid.UUID]
    tool: alignments.ToolId = "clustalo"
    order: alignments.Order = "given"


class TreeIn(BaseModel):
    alignment_run_id: uuid.UUID


class RunOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    tool_id: str
    tool_version: str | None
    run_by: str
    status: str
    settings: dict[str, Any]
    result: dict[str, Any] | None
    error: str | None
    started_at: datetime | None
    finished_at: datetime | None


class ResultsOut(BaseModel):
    project: ProjectOut
    alignment: RunOut | None
    tree: RunOut | None


@router.get("/results", response_model=ResultsOut)
def get_results(project: CurrentProject, session: SessionDep) -> dict[str, Any]:
    """Everything the Results screen shows: the newest alignment and its tree."""
    newest = (
        select(Workflow.id)
        .where(Workflow.project_id == project.id)
        .order_by(Workflow.created_at.desc())
        .limit(1)
        .scalar_subquery()
    )
    runs = {
        run.tool_id: run
        for run in session.scalars(
            select(StepRun)
            .join(WorkflowStep, StepRun.step_id == WorkflowStep.id)
            .where(WorkflowStep.workflow_id == newest, StepRun.is_selected)
        )
    }
    alignment = next((runs[tool] for tool in alignments.ALIGNERS if tool in runs), None)
    return {"project": project, "alignment": alignment, "tree": runs.get("fasttree")}


@router.post("/alignments", status_code=201, response_model=RunOut)
def create_alignment(body: AlignmentIn, project: CurrentProject, session: SessionDep) -> StepRun:
    """Line up sequences of this project."""
    return alignments.align(session, project.id, body.sequence_ids, body.tool, body.order)


@router.post("/trees", response_model=RunOut)
def create_tree(body: TreeIn, project: CurrentProject, session: SessionDep) -> StepRun:
    """Draw a family tree from a finished alignment with FastTree."""
    return trees.draw(session, project.id, body.alignment_run_id)


@router.get("/runs/{run_id}", response_model=RunOut)
def get_run(run_id: uuid.UUID, project: CurrentProject, session: SessionDep) -> StepRun:
    run = session.scalar(
        select(StepRun)
        .join(WorkflowStep, StepRun.step_id == WorkflowStep.id)
        .join(Workflow, WorkflowStep.workflow_id == Workflow.id)
        .where(StepRun.id == run_id, Workflow.project_id == project.id)
    )
    if run is None:
        raise HTTPException(status_code=404, detail="Run not found")
    return run
