"""Bringing sequences into a project."""

import re
import uuid
from dataclasses import dataclass
from datetime import timedelta

import httpx2
from sqlalchemy import select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.orm import Session

from app import cache
from app.models import Sequence
from app.tools import uniprot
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


def add_pasted(session: Session, project_id: uuid.UUID, pasted: Pasted) -> Sequence:
    row = Sequence(
        project_id=project_id,
        name=pasted.name,
        kind=pasted.kind,
        residues=pasted.residues,
        source="user",
    )
    session.add(row)
    session.commit()
    return row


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
