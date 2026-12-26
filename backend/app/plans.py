"""From a question to a plan that the user can approve."""

import uuid
from datetime import timedelta
from typing import Any

import httpx2
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app import cache, comparisons, queue
from app.config import get_settings
from app.models import AiCall, Project
from app.tools import aligner, planner, uniprot
from app.tools.errors import InvalidInput, NotFound, ToolUnavailable

KEEP_PLANS_FOR = timedelta(days=30)
KEEP_SEARCHES_FOR = timedelta(days=30)
TITLE_LENGTH = 80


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
    run_id: uuid.UUID,
    question: str,
) -> dict[str, Any]:
    """Ask the AI for a plan, and look every protein in it up in UniProt."""

    settings = get_settings()

    def ask_ai() -> dict[str, Any]:
        return _ask_ai(session, run_id, question)

    # Many students ask the same thing. Capitals and spaces make no difference.
    # The address keeps answers of the practice AI apart from real ones.
    same_question = cache.fingerprint(settings.gemini_base_url, " ".join(question.lower().split()))
    key = f"plan:{settings.gemini_model}:{planner.VERSION}:{same_question}"
    draft = planner.Draft.model_validate(
        cache.remember(session, key, queue.PLANNER, KEEP_PLANS_FOR, ask_ai)
    )
    plan = {
        "possible": draft.answer == "plan",
        "message": draft.message,
        "aligner": draft.aligner,
        "draw_tree": draft.draw_tree,
        "proteins": [],
        "missing": [],
    }
    if not plan["possible"]:
        return plan

    for wanted in draft.proteins[: planner.MAX_PROTEINS]:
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
    if len(plan["proteins"]) < aligner.MIN_SEQUENCES:
        raise NotFound(
            "UniProt does not have enough of these proteins to compare. Try another question."
        )
    # The first one is the reference, so it always takes part.
    plan["proteins"][0]["chosen"] = True
    session.get_one(Project, project_id).title = (
        draft.title[:TITLE_LENGTH] or question[:TITLE_LENGTH]
    )
    session.commit()
    return plan


def _ask_ai(session: Session, run_id: uuid.UUID, question: str) -> dict[str, Any]:
    settings = get_settings()
    if not settings.gemini_api_key:
        raise ToolUnavailable("The AI is not set up yet. You can still compare sequences yourself.")
    calls_today = session.scalar(
        select(func.count())
        .select_from(AiCall)
        .where(AiCall.created_at > func.now() - timedelta(days=1))
    )
    if calls_today >= settings.ai_calls_per_day:
        raise ToolUnavailable(
            "The AI has answered enough questions for today. Please try again tomorrow, or"
            " compare sequences yourself."
        )
    # Saved before the call, so that failed calls count too.
    call = AiCall(run_id=run_id)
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
