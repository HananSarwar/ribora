import uuid
from collections.abc import Iterator
from typing import Annotated

import httpx2
from fastapi import Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.orm import Session

from app.db import get_session
from app.models import Project, User

DEMO_EMAIL = "demo@example.com"

SessionDep = Annotated[Session, Depends(get_session)]


def get_http_client() -> Iterator[httpx2.Client]:
    with httpx2.Client(timeout=20, follow_redirects=True) as client:
        yield client


def get_current_user(session: SessionDep) -> User:
    """TODO: replace with real login. Until then everyone shares one demo user."""
    find = select(User).where(User.email == DEMO_EMAIL)
    user = session.scalar(find)
    if user is None:
        session.execute(insert(User).values(email=DEMO_EMAIL, name="Demo").on_conflict_do_nothing())
        session.commit()
        user = session.scalars(find).one()
    return user


HttpClientDep = Annotated[httpx2.Client, Depends(get_http_client)]
CurrentUser = Annotated[User, Depends(get_current_user)]


def get_project(project_id: uuid.UUID, session: SessionDep, user: CurrentUser) -> Project:
    """The project in the URL, only if it belongs to the current user."""
    project = session.get(Project, project_id)
    if project is None or project.user_id != user.id:
        raise HTTPException(status_code=404, detail="Project not found")
    return project


CurrentProject = Annotated[Project, Depends(get_project)]
