import uuid
from datetime import datetime
from typing import Annotated, Any

from fastapi import APIRouter, Query
from pydantic import BaseModel, ConfigDict

from app import projects
from app.api.deps import CurrentProject, CurrentUser, SessionDep
from app.api.fields import text_of
from app.models import Project

router = APIRouter(prefix="/projects", tags=["projects"])


class ProjectOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    title: str
    created_at: datetime


class ProjectSummaryOut(ProjectOut):
    # "ai" or "user". Null, like the status, when the project has nothing to run.
    made_by: str | None
    status: str | None
    # There is no approved plan yet.
    planning: bool
    steps: int


class ProjectIn(BaseModel):
    title: Annotated[str, text_of(200)]


@router.get("", response_model=list[ProjectSummaryOut])
def list_projects(
    session: SessionDep,
    user: CurrentUser,
    limit: Annotated[int, Query(ge=1, le=100)] = 20,
    after: uuid.UUID | None = None,
) -> list[dict[str, Any]]:
    """The newest projects first. For the next page, `after` is the last one of this page."""
    return projects.list_page(session, user.id, limit, after)


@router.patch("/{project_id}", response_model=ProjectOut)
def rename_project(body: ProjectIn, project: CurrentProject, session: SessionDep) -> Project:
    project.title = body.title
    session.commit()
    return project


@router.delete("/{project_id}", status_code=204)
def delete_project(project: CurrentProject, session: SessionDep) -> None:
    """Delete a project with everything in it."""
    session.delete(project)
    session.commit()
