"""Finding proteins that are similar to one sequence."""

import re
import uuid
from datetime import timedelta
from typing import Any

import httpx2
from sqlalchemy.orm import Session

from app import cache, queue, sequences
from app.models import Project, Sequence
from app.tools import blast, uniprot
from app.tools.errors import InvalidInput

KEEP_MATCHES_FOR = timedelta(days=30)
KEEP_FACTS_FOR = timedelta(days=30)


def start(
    session: Session,
    user_id: uuid.UUID,
    item: str | tuple[str, str],
    title: str | None = None,
) -> Project:
    """Queue a search for one UniProt ID or pasted (name, letters), in a new project."""
    name = item if isinstance(item, str) else item[0]
    project = Project(user_id=user_id, title=title or f"Similar to {name}")
    session.add(project)
    session.flush()
    queue.add(session, project.id, plan_steps(session, project.id, item))
    return project


def plan_steps(
    session: Session, project_id: uuid.UUID, item: str | tuple[str, str]
) -> list[queue.PlannedStep]:
    """The steps of a search. A pasted sequence is saved in the project first."""
    if isinstance(item, str):
        items = [{"accession": uniprot.clean_accession(item)}]
        get_sequence = [queue.PlannedStep("uniprot", {"items": items, "name_project": False})]
        blast_settings = {}
    else:
        pasted = sequences.clean([item])[0]
        if len(pasted.residues) < blast.MIN_LETTERS:
            raise InvalidInput(f"This needs at least {blast.MIN_LETTERS} letters.")
        sequence_id = sequences.add_pasted(session, project_id, pasted)
        get_sequence = []
        blast_settings = {"sequence_ids": [str(sequence_id)]}
    return [
        *get_sequence,
        queue.PlannedStep("blast", blast_settings),
        queue.PlannedStep("uniprot", {"facts": True}),
    ]


def find_matches(session: Session, sequence_id: str) -> dict[str, Any]:
    row = session.get_one(Sequence, uuid.UUID(sequence_id))
    query = {
        "name": row.name,
        "species": row.species,
        "accession": row.accession,
        "kind": row.kind,
        "letters": len(row.residues),
    }
    kind, residues = row.kind, row.residues
    searched_with = f"{blast.version()}, Swiss-Prot {blast.release()}"
    found = cache.remember(
        session,
        f"blast:{searched_with}:{cache.fingerprint(kind, residues)}",
        "blast",
        KEEP_MATCHES_FOR,
        lambda: {"hits": blast.search(kind, residues)},
    )
    return {"query": query, "hits": found["hits"], "searched_with": searched_with}


def add_facts(session: Session, client: httpx2.Client, matches: dict[str, Any]) -> dict[str, Any]:
    """Add everyday species names, and what the best match does in the body."""
    accessions = [hit["accession"] for hit in matches["hits"]]
    if not accessions:
        return matches | {"function": None}
    facts = cache.remember(
        session,
        f"uniprot-facts:{cache.fingerprint(accessions)}",
        "uniprot",
        KEEP_FACTS_FOR,
        lambda: uniprot.fetch_facts(client, accessions),
    )
    # UniProt may have merged an entry since our copy was made. Then the name from BLAST stays.
    hits = [
        hit | {"species": facts.get(hit["accession"], {}).get("species", hit["species"])}
        for hit in matches["hits"]
    ]
    function = next(
        (
            {"accession": hit["accession"], "text": _without_sources(text)}
            for hit in hits
            if (text := facts.get(hit["accession"], {}).get("function"))
        ),
        None,
    )
    return matches | {"hits": hits, "function": function}


def _without_sources(text: str) -> str:
    """Remove references such as " (PubMed:123, PubMed:456)"."""
    return re.sub(r" \((?:PubMed:\d+(?:, )?)+\)", "", text)
