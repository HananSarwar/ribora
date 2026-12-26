from fastapi import APIRouter

from app import searches
from app.api.deps import CurrentUser, SessionDep
from app.api.fields import Item, to_item
from app.api.projects import ProjectOut
from app.models import Project

router = APIRouter(tags=["searches"])


@router.post("/searches", status_code=202, response_model=ProjectOut)
def start_search(body: Item, session: SessionDep, user: CurrentUser) -> Project:
    """Queue a BLAST search for one UniProt entry or pasted sequence, in a new project."""
    return searches.start(session, user.id, to_item(body))
