import uuid
from datetime import datetime
from typing import Annotated

from fastapi import APIRouter
from pydantic import BaseModel, ConfigDict, StringConstraints
from sqlalchemy import select

from app import sequences
from app.api.deps import CurrentProject, CurrentUser, HttpClientDep, SessionDep
from app.models import Project, Sequence

router = APIRouter(prefix="/projects", tags=["projects"])


Title = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=200)]


class ProjectIn(BaseModel):
    title: Title


class ProjectOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    title: str
    created_at: datetime


class UniprotIn(BaseModel):
    accession: str


class SequenceOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    name: str
    species: str | None
    kind: str
    residues: str
    source: str
    accession: str | None


@router.post("", status_code=201, response_model=ProjectOut)
def create_project(body: ProjectIn, session: SessionDep, user: CurrentUser) -> Project:
    project = Project(user_id=user.id, title=body.title)
    session.add(project)
    session.commit()
    return project


@router.get("", response_model=list[ProjectOut])
def list_projects(session: SessionDep, user: CurrentUser) -> list[Project]:
    return list(
        session.scalars(
            select(Project).where(Project.user_id == user.id).order_by(Project.created_at.desc())
        )
    )


@router.post("/{project_id}/sequences/uniprot", response_model=SequenceOut)
def add_uniprot_sequence(
    body: UniprotIn, project: CurrentProject, session: SessionDep, client: HttpClientDep
) -> Sequence:
    """Fetch a protein from UniProt by its ID and save it in the project."""
    return sequences.add_from_uniprot(session, client, project.id, body.accession)


@router.get("/{project_id}/sequences", response_model=list[SequenceOut])
def list_sequences(project: CurrentProject, session: SessionDep) -> list[Sequence]:
    return list(
        session.scalars(
            select(Sequence)
            .where(Sequence.project_id == project.id)
            .order_by(Sequence.created_at, Sequence.id)
        )
    )
