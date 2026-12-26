"""From a question to a plan that the user can approve."""

import re
import uuid
from datetime import timedelta
from typing import Any

import httpx2
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app import cache, comparisons, queue, searches
from app.config import get_settings
from app.models import AiCall, Project
from app.tools import aligner, planner, uniprot
from app.tools.errors import InvalidInput, NotFound, ToolUnavailable

KEEP_PLANS_FOR = timedelta(days=30)
KEEP_SEARCHES_FOR = timedelta(days=30)
TITLE_LENGTH = 80
# A pasted sequence: capital letters, perhaps over several lines. Real words are shorter.
# Only the last line may be short.
SEQUENCE = re.compile(r"\b[A-Z]{15,}(?:\s+[A-Z]{10,})*(?:\s*\n[A-Z]+)?\b")


def ask(session: Session, user_id: uuid.UUID, question: str) -> Project:
    """Save the question in a new project and queue it for the AI."""
    title = question if len(question) <= TITLE_LENGTH else f"{question[: TITLE_LENGTH - 1]}…"
    project = Project(user_id=user_id, title=title)
    session.add(project)
    session.flush()
    step = queue.PlannedStep(queue.PLANNER, {"question": question})
    queue.add(session, project.id, [step], origin="ai", prompt=question)
    return project


def make(
    session: Session,
    client: httpx2.Client,
    project_id: uuid.UUID,
    question: str,
) -> dict[str, Any]:
    """Ask the AI for a plan, and look every protein in it up in UniProt."""

    settings = get_settings()

    def ask_ai() -> dict[str, Any]:
        return _ask_ai(session, project_id, asked)

    sequence, asked = _take_out_sequence(question)
    # Many students ask the same thing. Capitals and spaces make no difference.
    # The address keeps answers of the practice AI apart from real ones.
    same_question = cache.fingerprint(settings.gemini_base_url, " ".join(asked.lower().split()))
    key = f"plan:{settings.gemini_model}:{planner.VERSION}:{same_question}"
    draft = planner.Draft.model_validate(
        cache.remember(session, key, queue.PLANNER, KEEP_PLANS_FOR, ask_ai)
    )
    plan = {
        "task": draft.answer,
        "message": draft.message,
        "aligner": draft.aligner,
        "draw_tree": draft.draw_tree,
        "sequence": None,
        "proteins": [],
        "missing": [],
    }
    if draft.answer == "cannot":
        return plan
    if draft.answer == "search" and sequence:
        plan["sequence"] = sequence
    else:
        limit = 1 if draft.answer == "search" else planner.MAX_PROTEINS
        _look_up(session, client, plan, draft.proteins[:limit])
        fewest = 1 if draft.answer == "search" else aligner.MIN_SEQUENCES
        if len(plan["proteins"]) < fewest:
            raise NotFound("UniProt does not have enough of these proteins. Try another question.")
        # The first one is the reference, so it always takes part.
        plan["proteins"][0]["chosen"] = True
    session.get_one(Project, project_id).title = (draft.title or asked)[:TITLE_LENGTH]
    session.commit()
    return plan


def _take_out_sequence(question: str) -> tuple[str | None, str]:
    """The sequence in a question, and the question with a note in its place.

    The AI could change letters without anyone noticing, so it never handles sequences.
    """
    found = SEQUENCE.findall(question)
    if not found:
        return None, question
    if len(found) > 1:
        raise InvalidInput(
            "This question has more than one sequence. Paste them on the Compare sequences page."
        )
    sequence = "".join(found[0].split())
    return sequence, SEQUENCE.sub(f"[SEQUENCE of {len(sequence)} letters]", question)


def _look_up(
    session: Session,
    client: httpx2.Client,
    plan: dict[str, Any],
    proteins: list[planner.PlannedProtein],
) -> None:
    """Find each protein in UniProt and add it to the plan."""
    for wanted in proteins:
        found = _find(session, client, wanted)
        if found is None or found["length"] > aligner.MAX_LETTERS:
            plan["missing"].append(f"{wanted.protein} ({wanted.species})")
        elif found["accession"] not in [row["accession"] for row in plan["proteins"]]:
            plan["proteins"].append(
                {
                    **found,
                    "protein": wanted.protein,
                    "species": wanted.species,
                    "chosen": wanted.chosen,
                }
            )


def _ask_ai(session: Session, project_id: uuid.UUID, question: str) -> dict[str, Any]:
    settings = get_settings()
    if not settings.gemini_api_key:
        raise ToolUnavailable("The AI is not set up yet. You can still compare sequences yourself.")
    user_id = session.get_one(Project, project_id).user_id
    today = AiCall.created_at > func.now() - timedelta(days=1)
    calls, own_calls = session.execute(
        select(func.count(), func.count().filter(AiCall.user_id == user_id)).where(today)
    ).one()
    if own_calls >= settings.ai_calls_per_person:
        raise ToolUnavailable(
            f"You have asked the AI {settings.ai_calls_per_person} questions today, which is the"
            " limit. Please go on tomorrow, or compare sequences yourself."
        )
    if calls >= settings.ai_calls_per_day:
        raise ToolUnavailable(
            "The AI has answered enough questions for today. Please try again tomorrow, or"
            " compare sequences yourself."
        )
    # Saved before the call, so that failed calls count too.
    call = AiCall(user_id=user_id)
    session.add(call)
    session.commit()
    with planner.make_client(settings.gemini_api_key, settings.gemini_base_url) as client:
        answer = planner.plan(client, settings.gemini_model, question)
    call.input_tokens = answer.input_tokens
    call.output_tokens = answer.output_tokens
    session.commit()
    return answer.draft.model_dump()


def _find(
    session: Session, client: httpx2.Client, wanted: planner.PlannedProtein
) -> dict[str, Any] | None:
    terms = (wanted.gene, wanted.protein, wanted.scientific_name)
    return cache.remember(
        session,
        f"uniprot-search:{cache.fingerprint(*terms)}",
        "uniprot",
        KEEP_SEARCHES_FOR,
        lambda: {"found": uniprot.find(client, *terms)},
    )["found"]


def approve(session: Session, project_id: uuid.UUID, accessions: list[str]) -> None:
    """Queue the steps of the plan, for the proteins the user chose."""
    workflow = queue.newest(session, project_id, lock=True)
    if workflow is None or workflow.status != "draft":
        raise InvalidInput("There is no plan waiting for approval here.")
    plan = queue.selected_runs(session, workflow.id)[-1].result
    if plan["task"] == "cannot":
        raise InvalidInput("There is nothing to run in this plan.")
    if plan["task"] == "search":
        item = (
            plan["proteins"][0]["accession"]
            if plan["proteins"]
            else ("Your sequence", plan["sequence"])
        )
        queue.append(session, workflow, searches.plan_steps(session, project_id, item))
        return
    # In the order of the plan, which starts with the reference.
    chosen = [row["accession"] for row in plan["proteins"] if row["accession"] in accessions]
    if set(chosen) != set(accessions):
        raise InvalidInput("Some of these proteins are not in the plan.")
    if not chosen or chosen[0] != plan["proteins"][0]["accession"]:
        raise InvalidInput("The first protein of the plan always takes part.")
    aligner.check_count(len(chosen))
    steps = comparisons.plan_steps(
        [{"accession": accession} for accession in chosen],
        kind="protein",
        tool_id=plan["aligner"],
        draw_tree=plan["draw_tree"],
    )
    queue.append(session, workflow, steps)
