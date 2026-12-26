from typing import Annotated

from fastapi import APIRouter
from pydantic import BaseModel

from app import comparisons
from app.alignments import Order, ToolId
from app.api.deps import CurrentProject, CurrentUser, SessionDep
from app.api.fields import Item, text_of, to_item
from app.api.projects import ProjectOut
from app.models import Project

router = APIRouter(tags=["comparisons"])


class ComparisonIn(BaseModel):
    items: list[Item]
    title: Annotated[str, text_of(200)] | None = None
    tool: ToolId = "clustalo"
    order: Order = "given"


@router.post("/comparisons", status_code=202, response_model=ProjectOut)
def start_comparison(body: ComparisonIn, session: SessionDep, user: CurrentUser) -> Project:
    """Queue a comparison of UniProt entries and pasted sequences, in a new project."""
    items = [to_item(item) for item in body.items]
    return comparisons.start(session, user.id, items, body.title, body.tool, body.order)


@router.get("/projects/{project_id}/items", response_model=list[Item])
def list_items(project: CurrentProject, session: SessionDep) -> list[dict[str, str]]:
    """The sequences and IDs of the newest comparison, as the user entered them."""
    return comparisons.list_items(session, project.id)
