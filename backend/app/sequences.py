"""Bringing sequences into a project."""

import uuid
from datetime import timedelta

import httpx2
from sqlalchemy import select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.orm import Session

from app import cache
from app.models import Sequence
from app.tools import uniprot

# UniProt publishes a new release about every eight weeks.
KEEP_UNIPROT_FOR = timedelta(days=30)


def add_from_uniprot(
    session: Session, client: httpx2.Client, project_id: uuid.UUID, accession: str
) -> Sequence:
    """Save a UniProt entry in the project. Returns the saved one if it is already there."""
    accession = uniprot.clean_accession(accession)
    key = f"uniprot:{accession}:{uniprot.FIELDS}"
    data = cache.get(session, key)
    if data is None:
        data = uniprot.fetch(client, accession)
        entry = uniprot.parse(data)
        cache.put(session, key, "uniprot", data, KEEP_UNIPROT_FOR)
    else:
        entry = uniprot.parse(data)

    session.execute(
        insert(Sequence)
        .values(
            project_id=project_id,
            name=entry.name,
            species=entry.species,
            kind="protein",
            residues=entry.residues,
            source="uniprot",
            accession=entry.accession,
            parts=entry.parts,
        )
        .on_conflict_do_nothing(
            index_elements=[Sequence.project_id, Sequence.source, Sequence.accession]
        )
    )
    session.commit()
    return session.scalars(
        select(Sequence).where(
            Sequence.project_id == project_id,
            Sequence.source == "uniprot",
            Sequence.accession == entry.accession,
        )
    ).one()
