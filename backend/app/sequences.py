"""Bringing sequences into a project."""

import re
import uuid
from dataclasses import dataclass
from datetime import timedelta
from typing import Any

import httpx2
from sqlalchemy import select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.orm import Session

from app import cache
from app.models import Project, Sequence
from app.tools import aligner, uniprot
from app.tools.errors import InvalidInput

# UniProt publishes a new release about every eight weeks.
KEEP_UNIPROT_FOR = timedelta(days=30)

NUCLEOTIDES = set("ACGTUN")
# Letters for "one of several nucleotides", such as R for A or G.
NUCLEOTIDE_CODES = NUCLEOTIDES | set("RYSWKMBDHV")
# A short protein can look like DNA by chance.
SHORT = 20


@dataclass(frozen=True)
class Pasted:
    name: str
    residues: str
    kind: str


def clean(pasted: list[tuple[str, str]], with_proteins: bool = False) -> list[Pasted]:
    """Tidy pasted (name, letters) pairs and work out what they are.

    `with_proteins` says that they are compared with proteins from elsewhere.
    """
    tidy = []
    for name, text in pasted:
        # Gaps come along when people paste an old alignment, and "*" marks the end.
        residues = re.sub(r"[\s.-]", "", text).upper().removesuffix("*")
        if not residues:
            raise InvalidInput(f"{name} has no letters.")
        wrong = re.search(r"[^A-Z]", residues)
        if wrong:
            raise InvalidInput(f"{name} has a character that is not a letter: {wrong[0]}")
        if len(residues) > aligner.MAX_LETTERS:
            raise InvalidInput(f"{name} has more than {aligner.MAX_LETTERS} letters.")
        tidy.append((name, residues))
    kinds = [_guess_kind(residues) for _, residues in tidy]
    if with_proteins or "protein" in kinds:
        kinds = [
            "protein" if len(residues) < SHORT else kind
            for kind, (_, residues) in zip(kinds, tidy, strict=True)
        ]
    return [
        Pasted(name, residues, kind) for (name, residues), kind in zip(tidy, kinds, strict=True)
    ]


def _guess_kind(residues: str) -> str:
    common = sum(letter in NUCLEOTIDES for letter in residues)
    if not NUCLEOTIDE_CODES.issuperset(residues) or common < 0.9 * len(residues):
        return "protein"
    return "rna" if "U" in residues and "T" not in residues else "dna"


def add_pasted(session: Session, project_id: uuid.UUID, pasted: Pasted) -> uuid.UUID:
    row = Sequence(
        project_id=project_id,
        name=pasted.name,
        kind=pasted.kind,
        residues=pasted.residues,
        source="user",
    )
    session.add(row)
    session.flush()
    return row.id


def list_names(names: list[str]) -> str:
    """A title such as "Human, Pig and 3 more"."""
    if len(names) == 2:
        return f"{names[0]} and {names[1]}"
    if len(names) == 3:
        return f"{names[0]}, {names[1]} and {names[2]}"
    return f"{names[0]}, {names[1]} and {len(names) - 2} more"


def fetch_all(
    session: Session,
    client: httpx2.Client,
    project_id: uuid.UUID,
    items: list[dict[str, str]],
    name_project: bool,
) -> dict[str, list[str]]:
    """Fetch the UniProt entries among the items. The others are already in the project."""
    ids = [
        str(_add_from_uniprot(session, client, project_id, item["accession"]))
        if "accession" in item
        else item["sequence_id"]
        for item in items
    ]
    if len(set(ids)) < len(ids):
        # UniProt keeps old IDs, so two different IDs can lead to one entry.
        raise InvalidInput("Two of these UniProt IDs are the same protein. Leave one out.")
    if name_project:
        _name_project(session, project_id, ids)
    return {"sequence_ids": ids}


def _add_from_uniprot(
    session: Session, client: httpx2.Client, project_id: uuid.UUID, accession: str
) -> uuid.UUID:
    """Save a UniProt entry in the project, unless it is already there."""

    def fetch() -> dict[str, Any]:
        data = uniprot.fetch(client, accession)
        # Only keep an answer we can read.
        uniprot.parse(data)
        return data

    key = f"uniprot:{accession}:{uniprot.FIELDS}"
    entry = uniprot.parse(cache.remember(session, key, "uniprot", KEEP_UNIPROT_FOR, fetch))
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
        select(Sequence.id).where(
            Sequence.project_id == project_id,
            Sequence.source == "uniprot",
            Sequence.accession == entry.accession,
        )
    ).one()


def _name_project(session: Session, project_id: uuid.UUID, sequence_ids: list[str]) -> None:
    rows = {
        str(row.id): row
        for row in session.scalars(select(Sequence).where(Sequence.project_id == project_id))
    }
    names = [rows[id_].species or rows[id_].name for id_ in sequence_ids]
    if len(set(names)) < len(names):
        # Two proteins of one species: their own names say more.
        names = [rows[id_].name for id_ in sequence_ids]
    session.get_one(Project, project_id).title = list_names(names)
    session.commit()
