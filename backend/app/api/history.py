import uuid
from datetime import datetime
from typing import Annotated, Any

from fastapi import APIRouter, Query
from pydantic import BaseModel

from app import history
from app.api.deps import CurrentUser, SessionDep

router = APIRouter(tags=["history"])


class EventOut(BaseModel):
    id: uuid.UUID
    project_id: uuid.UUID
    project_title: str
    tool_id: str
    tool_version: str | None
    # "ai" or "user".
    run_by: str
    # "done" or "failed".
    status: str
    error: str | None
    finished_at: datetime
    # How many sequences or matches it was about.
    count: int | None
    # What the user asked, if the AI made a plan.
    question: str | None
    # The order of an alignment, "given" or "similar".
    order: str | None
    # Whether UniProt told about matches. Otherwise it gave sequences.
    is_facts: bool


@router.get("/history", response_model=list[EventOut])
def list_history(
    session: SessionDep,
    user: CurrentUser,
    show: history.Show = "all",
    limit: Annotated[int, Query(ge=1, le=100)] = 20,
    after: uuid.UUID | None = None,
) -> list[dict[str, Any]]:
    """What ran, newest first. For the next page, `after` is the last one of this page."""
    return history.list_page(session, user.id, show, limit, after)
