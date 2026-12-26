"""Starting a comparison, and reading back what was compared."""

import uuid

from sqlalchemy import select
from sqlalchemy.orm import Session

from app import queue, sequences
from app.alignments import Order, ToolId
from app.models import Project, Sequence
from app.tools import aligner, uniprot
from app.tools.errors import InvalidInput

MIN_FOR_TREE = 3


def start(
    session: Session,
    user_id: uuid.UUID,
    items: list[str | tuple[str, str]],
    title: str | None = None,
    tool_id: ToolId = "clustalo",
    order: Order = "given",
) -> Project:
    """Save the sequences in a new project and queue the work on them.

    Each item is a UniProt ID or a pasted (name, letters). Everything that can be
    checked without a tool is checked here, so the user hears about it at once.
    """
    aligner.check_count(len(items))
    accessions = [uniprot.clean_accession(item) for item in items if isinstance(item, str)]
    if len(set(accessions)) < len(accessions):
        raise InvalidInput("Write each UniProt ID only once.")
    from_user = [item for item in items if not isinstance(item, str)]
    # UniProt has only proteins.
    pasted = sequences.clean(from_user, with_proteins=bool(accessions))
    kinds = {row.kind for row in pasted} | ({"protein"} if accessions else set())
    if len(kinds) > 1:
        raise InvalidInput("Proteins, DNA and RNA cannot be compared with each other.")
    kind = kinds.pop()

    # Until UniProt tells us the names, its IDs stand in for them.
    names = [item if isinstance(item, str) else item[0] for item in items]
    project = Project(user_id=user_id, title=title or sequences.list_names(names))
    session.add(project)
    session.flush()
    saved = iter(sequences.add_pasted(session, project.id, row) for row in pasted)
    waiting_accessions = iter(accessions)
    references = [
        {"accession": next(waiting_accessions)}
        if isinstance(item, str)
        else {"sequence_id": str(next(saved))}
        for item in items
    ]

    steps = []
    alignment_settings = {"kind": kind, "order": order}
    if accessions:
        settings = {"items": references, "name_project": title is None}
        steps.append(queue.PlannedStep("uniprot", settings))
    else:
        alignment_settings["sequence_ids"] = [item["sequence_id"] for item in references]
    steps.append(queue.PlannedStep(tool_id, alignment_settings))
    if len(items) >= MIN_FOR_TREE:
        steps.append(queue.PlannedStep("fasttree", {"kind": kind}))
    queue.add(session, project.id, steps)
    return project


def list_items(session: Session, project_id: uuid.UUID) -> list[dict[str, str]]:
    """What the user entered for the newest comparison, in the same order."""
    workflow = queue.newest(session, project_id)
    if workflow is None:
        return []
    settings = queue.selected_runs(session, workflow.id)[0].settings
    references = settings.get("items") or [{"sequence_id": id_} for id_ in settings["sequence_ids"]]
    saved = {
        str(row.id): row
        for row in session.scalars(select(Sequence).where(Sequence.project_id == project_id))
    }
    items = []
    for reference in references:
        if "accession" in reference:
            items.append(reference)
            continue
        row = saved[reference["sequence_id"]]
        items.append(
            {"accession": row.accession}
            if row.accession
            else {"name": row.name, "residues": row.residues}
        )
    return items
