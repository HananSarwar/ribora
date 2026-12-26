import uuid
from datetime import datetime
from typing import Annotated

from fastapi import APIRouter, Query
from pydantic import BaseModel, ConfigDict
from sqlalchemy import select, tuple_

from app.api.deps import CurrentUser, SessionDep
from app.models import Project

router = APIRouter(prefix="/projects", tags=["projects"])


class ProjectOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    title: str
    created_at: datetime


@router.get("", response_model=list[ProjectOut])
def list_projects(
    session: SessionDep,
    user: CurrentUser,
    limit: Annotated[int, Query(ge=1, le=100)] = 20,
    after: uuid.UUID | None = None,
) -> list[Project]:
    """The newest projects first. For the next page, `after` is the last one of this page."""
    age = tuple_(Project.created_at, Project.id)
    find = select(Project).where(Project.user_id == user.id)
    if after is not None:
        last = select(Project.created_at, Project.id).where(Project.id == after)
        find = find.where(age < last.scalar_subquery())
    return list(
        session.scalars(find.order_by(Project.created_at.desc(), Project.id.desc()).limit(limit))
    )
