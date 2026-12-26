"""Lining up the sequences of a project."""

import uuid
from datetime import timedelta
from typing import Any, Literal

from sqlalchemy import select
from sqlalchemy.orm import Session

from app import cache
from app.models import Sequence
from app.tools import clustalo, mafft

ALIGNERS = {"clustalo": clustalo, "mafft": mafft}
ToolId = Literal["clustalo", "mafft"]
Order = Literal["given", "similar"]

KEEP_ALIGNMENTS_FOR = timedelta(days=30)


def align(
    session: Session,
    project_id: uuid.UUID,
    sequence_ids: list[uuid.UUID],
    tool_id: ToolId,
    kind: str,
    order: Order,
) -> dict[str, Any]:
    """Line up the chosen sequences.

    The first one stays on top, because the others are compared with it. With the
    order "similar", the rest follow from most to least like it.
    """
    found = {
        row.id: row
        for row in session.scalars(
            select(Sequence).where(Sequence.project_id == project_id, Sequence.id.in_(sequence_ids))
        )
    }
    # Names are copied so the result still reads the same if a sequence is deleted.
    rows = [
        {
            "sequence_id": str(id_),
            "name": found[id_].name,
            "species": found[id_].species,
            "accession": found[id_].accession,
            "parts": found[id_].parts,
        }
        for id_ in sequence_ids
    ]
    residues = [found[id_].residues for id_ in sequence_ids]

    tool = ALIGNERS[tool_id]
    aligned = cache.remember(
        session,
        f"{tool_id}:{tool.version()}:{cache.fingerprint(kind, residues)}",
        tool_id,
        KEEP_ALIGNMENTS_FOR,
        lambda: {"aligned": tool.align(kind, residues)},
    )["aligned"]
    for row, letters in zip(rows, aligned, strict=True):
        row["aligned"] = letters

    if order == "similar":
        # The first has no differences with itself, and sorting keeps ties in place.
        rows.sort(key=lambda row: _differences(aligned[0], row["aligned"]))
    return {"rows": rows}


def _differences(first: str, second: str) -> int:
    return sum(a != b for a, b in zip(first, second, strict=True))
