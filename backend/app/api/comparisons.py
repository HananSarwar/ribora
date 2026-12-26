from typing import Annotated

from fastapi import APIRouter
from pydantic import BaseModel, ConfigDict, StringConstraints

from app import comparisons
from app.alignments import Order, ToolId
from app.api.deps import CurrentUser, HttpClientDep, SessionDep
from app.api.projects import ProjectOut, Title
from app.models import Project

router = APIRouter(tags=["comparisons"])


class UniprotItem(BaseModel):
    model_config = ConfigDict(extra="forbid")

    accession: str


class PastedItem(BaseModel):
    model_config = ConfigDict(extra="forbid")

    name: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=100)]
    residues: str


class ComparisonIn(BaseModel):
    items: list[UniprotItem | PastedItem]
    title: Title | None = None
    tool: ToolId = "clustalo"
    order: Order = "given"


@router.post("/comparisons", status_code=201, response_model=ProjectOut)
def create_comparison(
    body: ComparisonIn, session: SessionDep, client: HttpClientDep, user: CurrentUser
) -> Project:
    """Compare UniProt entries and pasted sequences in a new project."""
    items = [
        item.accession if isinstance(item, UniprotItem) else (item.name, item.residues)
        for item in body.items
    ]
    return comparisons.compare(session, client, user.id, items, body.title, body.tool, body.order)
