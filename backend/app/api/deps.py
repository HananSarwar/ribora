import uuid
from typing import Annotated

from fastapi import Cookie, Depends, HTTPException
from sqlalchemy.orm import Session

from app import accounts
from app.db import get_session
from app.models import Project, User

LOGIN_COOKIE = "ribora_login"

SessionDep = Annotated[Session, Depends(get_session)]
LoginToken = Annotated[str | None, Cookie(alias=LOGIN_COOKIE)]


def get_optional_user(session: SessionDep, token: LoginToken = None) -> User | None:
    return accounts.find_user(session, token) if token else None


OptionalUser = Annotated[User | None, Depends(get_optional_user)]


def get_current_user(user: OptionalUser) -> User:
    if user is None:
        raise HTTPException(status_code=401, detail="Please log in first.")
    return user


CurrentUser = Annotated[User, Depends(get_current_user)]


def get_project(project_id: uuid.UUID, session: SessionDep, user: CurrentUser) -> Project:
    """The project with this ID, only if it belongs to the current user."""
    project = session.get(Project, project_id)
    if project is None or project.user_id != user.id:
        raise HTTPException(status_code=404, detail="Project not found")
    return project


CurrentProject = Annotated[Project, Depends(get_project)]
