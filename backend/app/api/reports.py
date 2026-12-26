from typing import Annotated, Any, Literal

from fastapi import APIRouter
from pydantic import BaseModel, StringConstraints

from app import reports
from app.api.deps import CurrentProject, SessionDep

router = APIRouter(prefix="/projects/{project_id}/report", tags=["reports"])

# PostgreSQL cannot store the character with code 0.
LongText = Annotated[str, StringConstraints(max_length=20_000, pattern=r"^[^\x00]*$")]


class ReportChanges(BaseModel):
    """Null where the user left the draft as it was."""

    title: LongText | None = None
    byline: LongText | None = None
    method: LongText | None = None
    results: LongText | None = None
    # Parts that the user left out.
    hidden: list[Literal["method", "results", "alignment", "tree", "matches", "references"]] = []


@router.get("", response_model=ReportChanges)
def get_report(project: CurrentProject, session: SessionDep) -> dict[str, Any]:
    return reports.find_changes(session, project.id)


@router.put("", status_code=204)
def save_report(body: ReportChanges, project: CurrentProject, session: SessionDep) -> None:
    reports.save_changes(session, project.id, body.model_dump())
