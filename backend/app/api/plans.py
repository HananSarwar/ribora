from typing import Annotated, Any

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

from app import plans, queue
from app.api.deps import CurrentProject, CurrentUser, SessionDep
from app.api.fields import text_of
from app.api.projects import ProjectOut
from app.models import Project

router = APIRouter(tags=["plans"])


class QuestionIn(BaseModel):
    question: Annotated[str, text_of(3000)]


class ProteinOut(BaseModel):
    accession: str
    protein: str
    species: str
    length: int
    chosen: bool


class PlanOut(BaseModel):
    # "cannot" when the AI explains in `message` why it cannot plan this.
    task: str
    message: str
    aligner: str
    draw_tree: bool
    # The sequence to search with, if the question had one.
    sequence: str | None
    # The first one is the reference and always takes part.
    proteins: list[ProteinOut]
    # What UniProt does not have.
    missing: list[str]


class PlanProgressOut(BaseModel):
    project: ProjectOut
    question: str
    # "draft" means that the plan waits for the user.
    status: str
    ahead: int
    error: str | None
    plan: PlanOut | None


class ApprovalIn(BaseModel):
    accessions: list[str]


@router.post("/questions", status_code=202, response_model=ProjectOut)
def ask_question(body: QuestionIn, session: SessionDep, user: CurrentUser) -> Project:
    """Queue a question for the AI, in a new project."""
    return plans.ask(session, user.id, body.question)


@router.get("/projects/{project_id}/plan", response_model=PlanProgressOut)
def get_plan(project: CurrentProject, session: SessionDep) -> dict[str, Any]:
    workflow = queue.newest(session, project.id)
    if workflow is None or workflow.prompt is None:
        raise HTTPException(status_code=404, detail="This project was not planned by the AI.")
    planning = queue.selected_runs(session, workflow.id)[0]
    return {
        "project": project,
        "question": workflow.prompt,
        "status": workflow.status,
        "ahead": queue.count_ahead(session, workflow),
        "error": planning.error,
        "plan": planning.result,
    }


@router.post("/projects/{project_id}/approve", status_code=204)
def approve_plan(body: ApprovalIn, project: CurrentProject, session: SessionDep) -> None:
    """Run the plan with the chosen proteins."""
    plans.approve(session, project.id, body.accessions)
