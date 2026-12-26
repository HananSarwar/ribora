"""Everything behind the Compare sequences screen, in one go."""

import uuid
from typing import Any

import httpx2
from sqlalchemy.orm import Session

from app import alignments, sequences, trees
from app.models import Project
from app.tools import aligner


def compare(
    session: Session,
    client: httpx2.Client,
    user_id: uuid.UUID,
    items: list[str | tuple[str, str]],
    title: str | None = None,
    tool_id: alignments.ToolId = "clustalo",
    order: alignments.Order = "given",
) -> Project:
    """Save the sequences in a new project, line them up and draw their tree.

    Each item is a UniProt ID or a pasted (name, letters). If anything fails,
    no project is left behind.
    """
    aligner.check_count(len(items))
    from_user = [item for item in items if not isinstance(item, str)]
    # UniProt has only proteins.
    pasted = iter(sequences.clean(from_user, with_proteins=len(from_user) < len(items)))

    project = Project(user_id=user_id, title=title or "Comparison")
    session.add(project)
    session.commit()
    project_id = project.id
    try:
        ids = [
            sequences.add_from_uniprot(session, client, project_id, item).id
            if isinstance(item, str)
            else sequences.add_pasted(session, project_id, next(pasted)).id
            for item in items
        ]
        alignment = alignments.align(session, project_id, ids, tool_id, order)
        rows = alignment.result["rows"]
        if len(rows) >= 3:
            trees.draw(session, project_id, alignment.id)
        if title is None:
            project.title = _title(rows)
        session.commit()
    except Exception:
        session.rollback()
        session.delete(session.get_one(Project, project_id))
        session.commit()
        raise
    return project


def _title(rows: list[dict[str, Any]]) -> str:
    names = [row["species"] or row["name"] for row in rows]
    if len(set(names)) < len(names):
        # Two proteins of one species: their own names say more.
        names = [row["name"] for row in rows]
    if len(names) == 2:
        return f"{names[0]} and {names[1]}"
    if len(names) == 3:
        return f"{names[0]}, {names[1]} and {names[2]}"
    return f"{names[0]}, {names[1]} and {len(names) - 2} more"
