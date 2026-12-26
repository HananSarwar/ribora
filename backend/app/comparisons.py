"""Starting a comparison, and reading back what was compared."""

import uuid

from sqlalchemy import select
from sqlalchemy.orm import Session

from app import queue, sequences
from app.alignments import Order, ToolId
from app.models import Project, Sequence, StepRun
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
    repeats: Project | None = None,
) -> Project:
    """Save the sequences in a new project and queue the work on them.

    Each item is a UniProt ID or a pasted (name, letters). Everything that can be
    checked without a tool is checked here, so the user hears about it at once.
    `repeats` is a project with the same task, to compare the results with.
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
    if repeats and not title:
        title = repeats.title if repeats.repeats_id else f"{repeats.title} (my run)"
    project = Project(
        user_id=user_id,
        title=title or sequences.list_names(names),
        # A repeated repetition still belongs to the first run.
        repeats_id=(repeats.repeats_id or repeats.id) if repeats else None,
    )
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

    steps = plan_steps(references, kind, tool_id, order, name_project=title is None)
    queue.add(session, project.id, steps)
    return project


def plan_steps(
    references: list[dict[str, str]],
    kind: str,
    tool_id: ToolId,
    order: Order = "given",
    name_project: bool = False,
    draw_tree: bool = True,
) -> list[queue.PlannedStep]:
    """The steps that compare these UniProt entries ("accession") and saved "sequence_id"s."""
    steps = []
    alignment_settings = {"kind": kind, "order": order}
    if any("accession" in reference for reference in references):
        settings = {"items": references, "name_project": name_project}
        steps.append(queue.PlannedStep("uniprot", settings))
    else:
        alignment_settings["sequence_ids"] = [item["sequence_id"] for item in references]
    steps.append(queue.PlannedStep(tool_id, alignment_settings))
    if draw_tree and len(references) >= MIN_FOR_TREE:
        steps.append(queue.PlannedStep("fasttree", {"kind": kind}))
    return steps


def list_items(session: Session, project_id: uuid.UUID) -> list[dict[str, str]]:
    """What the user entered for the newest comparison, in the same order."""
    workflow = queue.newest(session, project_id)
    if workflow is None:
        return []
    references = _find_references(queue.selected_runs(session, workflow.id))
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


def _find_references(runs: list[StepRun]) -> list[dict[str, str]]:
    for run in runs:
        if "items" in run.settings:
            return run.settings["items"]
        if "sequence_ids" in run.settings:
            return [{"sequence_id": id_} for id_ in run.settings["sequence_ids"]]
    # A plan that the user has not approved yet.
    return []
