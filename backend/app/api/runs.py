import uuid
from typing import Any

from fastapi import APIRouter
from pydantic import BaseModel, ConfigDict

from app import projects, queue
from app.alignments import ALIGNERS
from app.api.deps import CurrentProject, SessionDep
from app.api.projects import ProjectOut

router = APIRouter(prefix="/projects/{project_id}", tags=["runs"])


class StepOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    tool_id: str
    status: str
    error: str | None


class ProgressOut(BaseModel):
    project: ProjectOut
    # The AI has not made a plan yet, or the user has not approved it.
    planning: bool
    # Null when the project has nothing to run.
    status: str | None
    # How many others start before this one.
    ahead: int
    steps: list[StepOut]


class RunOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    tool_id: str
    tool_version: str | None
    settings: dict[str, Any]
    result: dict[str, Any]


class ResultsOut(BaseModel):
    project: ProjectOut
    status: str | None
    # "ai" or "user". Null, like the status, when the project has nothing to run.
    made_by: str | None
    # The first run, if this project repeats one.
    repeats_id: uuid.UUID | None
    # The newest project that repeats this one.
    repeated_by_id: uuid.UUID | None
    # Similar proteins that BLAST found.
    matches: RunOut | None
    alignment: RunOut | None
    tree: RunOut | None


@router.get("/progress", response_model=ProgressOut)
def get_progress(project: CurrentProject, session: SessionDep) -> dict[str, Any]:
    """How far the newest workflow is. The Running screen asks this again and again."""
    workflow = queue.newest(session, project.id)
    if workflow is None:
        return {"project": project, "planning": False, "status": None, "ahead": 0, "steps": []}
    runs = queue.selected_runs(session, workflow.id)
    return {
        "project": project,
        "planning": runs[-1].tool_id == queue.PLANNER,
        "status": workflow.status,
        "ahead": queue.count_ahead(session, workflow),
        "steps": [run for run in runs if run.tool_id != queue.PLANNER],
    }


@router.get("/results", response_model=ResultsOut)
def get_results(project: CurrentProject, session: SessionDep) -> dict[str, Any]:
    """Everything the Results screen shows: the newest alignment and its tree."""
    workflow = queue.newest(session, project.id)
    runs = queue.selected_runs(session, workflow.id) if workflow else []
    done = {run.tool_id: run for run in runs if run.status == "done"}
    # The last step of a search returns the matches together with facts about them.
    matches = runs[-1] if "blast" in done and runs[-1].status == "done" else None
    return {
        "project": project,
        "status": workflow.status if workflow else None,
        "made_by": workflow.origin if workflow else None,
        "repeats_id": project.repeats_id,
        "repeated_by_id": projects.find_repetition(session, project.id),
        "matches": matches,
        "alignment": next((done[tool] for tool in ALIGNERS if tool in done), None),
        "tree": done.get("fasttree"),
    }


@router.post("/stop", status_code=204)
def stop(project: CurrentProject, session: SessionDep) -> None:
    queue.stop(session, project.id)


@router.post("/retry", status_code=204)
def retry(project: CurrentProject, session: SessionDep) -> None:
    """Continue after a failure or a stop. Finished steps keep their results."""
    queue.retry(session, project.id)
