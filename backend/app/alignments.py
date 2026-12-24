"""Lining up the sequences of a project."""

import uuid
from datetime import UTC, datetime

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import Sequence, StepRun, Workflow, WorkflowStep
from app.tools import clustalo
from app.tools.errors import InvalidInput


def align(session: Session, project_id: uuid.UUID, sequence_ids: list[uuid.UUID]) -> StepRun:
    """Line up the chosen sequences, in the order given, and save the result as a run."""
    if len(set(sequence_ids)) != len(sequence_ids):
        raise InvalidInput("Choose each sequence only once.")
    found = {
        row.id: row
        for row in session.scalars(
            select(Sequence).where(Sequence.project_id == project_id, Sequence.id.in_(sequence_ids))
        )
    }
    if len(found) != len(sequence_ids):
        raise InvalidInput("Some of these sequences are not in this project.")
    sequences = [found[id_] for id_ in sequence_ids]
    kinds = {row.kind for row in sequences}
    if len(kinds) > 1:
        raise InvalidInput("Proteins, DNA and RNA cannot be compared with each other.")

    kind = kinds.pop() if kinds else "protein"

    started_at = datetime.now(UTC)
    aligned = clustalo.align(kind, [row.residues for row in sequences])
    finished_at = datetime.now(UTC)

    workflow = Workflow(project_id=project_id, origin="user", status="done")
    session.add(workflow)
    session.flush()
    step = WorkflowStep(workflow_id=workflow.id, step_no=1, tool_id="clustalo", done_by="user")
    session.add(step)
    session.flush()
    run = StepRun(
        step_id=step.id,
        tool_id="clustalo",
        tool_version=clustalo.version(),
        run_by="user",
        status="done",
        settings={"sequence_ids": [str(id_) for id_ in sequence_ids], "kind": kind},
        # Names are copied so the result still reads the same if a sequence is deleted.
        result={
            "rows": [
                {
                    "sequence_id": str(row.id),
                    "name": row.name,
                    "species": row.species,
                    "accession": row.accession,
                    "parts": row.parts,
                    "aligned": letters,
                }
                for row, letters in zip(sequences, aligned, strict=True)
            ]
        },
        is_selected=True,
        started_at=started_at,
        finished_at=finished_at,
    )
    session.add(run)
    session.commit()
    return run
