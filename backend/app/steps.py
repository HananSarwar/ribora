"""What each step of a workflow does."""

import uuid
from typing import Any

import httpx2
from sqlalchemy.orm import Session

from app import alignments, plans, queue, searches, sequences, trees
from app.config import get_settings
from app.tools import fasttree


def run(
    session: Session, client: httpx2.Client, project_id: uuid.UUID, step: queue.Step
) -> tuple[dict[str, Any], str | None]:
    """Run one step. Returns its result and the version of the tool."""
    match step.tool_id:
        case queue.PLANNER:
            question = step.settings["question"]
            plan = plans.make(session, client, project_id, step.run_id, question)
            return plan, get_settings().gemini_model
        case "uniprot" if "facts" in step.settings:
            return searches.add_facts(session, client, step.input), None
        case "uniprot":
            result = sequences.fetch_all(
                session, client, project_id, step.settings["items"], step.settings["name_project"]
            )
            return result, None
        case "blast":
            [sequence_id] = (step.input or step.settings)["sequence_ids"]
            matches = searches.find_matches(session, sequence_id)
            return matches, matches["searched_with"]
        case "clustalo" | "mafft":
            # Pasted sequences are saved before the workflow starts, so nothing comes before.
            chosen = step.input or step.settings
            result = alignments.align(
                session,
                project_id,
                [uuid.UUID(id_) for id_ in chosen["sequence_ids"]],
                step.tool_id,
                step.settings["kind"],
                step.settings["order"],
            )
            return result, alignments.ALIGNERS[step.tool_id].version()
        case "fasttree":
            aligned = [row["aligned"] for row in step.input["rows"]]
            return trees.draw(session, step.settings["kind"], aligned), fasttree.version()
        case _:
            raise ValueError(f"No step uses the tool {step.tool_id}")
