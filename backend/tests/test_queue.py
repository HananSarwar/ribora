import threading

import httpx2
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import select, text
from sqlalchemy.exc import OperationalError
from sqlalchemy.orm import Session

from app import alignments, queue, worker
from app.main import app
from app.models import ApiCache, User
from tests.conftest import pasted

ITEMS = [pasted("a", "MALWMRLLPL"), pasted("b", "MALWMRLLPK"), pasted("c", "MALWMRLLPR")]


@pytest.fixture
def start(api):
    def start(items=ITEMS):
        return f"/projects/{api.post('/comparisons', json={'items': items}).json()['id']}"

    return start


@pytest.fixture
def progress(api):
    """The status of a project and of its steps."""

    def progress(project):
        answer = api.get(f"{project}/progress").json()
        return answer["status"], [step["status"] for step in answer["steps"]]

    return progress


def expire_claims(session):
    session.execute(text("UPDATE workflows SET claimed_until = now() - interval '1 second'"))


def test_from_waiting_to_done(api, start, work):
    first, second = start(), start([{"accession": "P01308"}, *ITEMS])
    answer = api.get(f"{second}/progress").json()
    assert (answer["status"], answer["ahead"]) == ("queued", 1)
    assert [step["tool_id"] for step in answer["steps"]] == ["uniprot", "clustalo", "fasttree"]
    assert api.get(f"{second}/results").json()["alignment"] is None

    work()
    for project in (first, second):
        answer = api.get(f"{project}/progress").json()
        assert (answer["status"], answer["ahead"]) == ("done", 0)
        assert {step["status"] for step in answer["steps"]} == {"done"}


def test_the_longest_waiting_goes_first(session, start):
    projects = [start(), start()]
    claimed = [f"/projects/{queue.claim(session, 'tools').project_id}" for _ in projects]
    assert claimed == projects
    assert queue.claim(session, "tools") is None


def test_another_worker_continues_after_a_crash(session, start, progress, work):
    project = start()
    crashed = queue.claim(session, "tools")
    step = queue.start_next_step(session, crashed)
    queue.finish_step(session, crashed, step, {"rows": [{"aligned": "MALW"}] * 3}, "1")
    queue.start_next_step(session, crashed)
    work()
    assert progress(project) == ("running", ["done", "running"])

    expire_claims(session)
    work()
    assert progress(project) == ("done", ["done", "done"])
    # The first worker was only slow. Its answer comes too late.
    with pytest.raises(queue.ClaimLost):
        queue.start_next_step(session, crashed)


def test_a_renewed_claim_is_not_taken(session, start):
    start()
    job = queue.claim(session, "tools")
    expire_claims(session)
    queue.renew(session, job)
    assert queue.claim(session, "tools") is None


def test_a_workflow_that_keeps_crashing_fails(session, start, progress, work):
    project = start()
    for _ in range(queue.MAX_ATTEMPTS):
        queue.claim(session, "tools")
        expire_claims(session)
    work()
    assert progress(project) == ("failed", ["failed", "queued"])


def test_a_failure_is_explained_and_can_be_retried(api, start, progress, work, uniprot):
    project = start([*ITEMS, {"accession": "P01308"}])
    uniprot.answer = httpx2.Response(503)
    work()
    assert progress(project) == ("failed", ["failed", "queued", "queued"])
    assert "UniProt is busy" in api.get(f"{project}/progress").json()["steps"][0]["error"]

    uniprot.answer = None
    assert api.post(f"{project}/retry").status_code == 204
    assert api.get(f"{project}/progress").json()["steps"][0]["error"] is None
    work()
    assert progress(project) == ("done", ["done"] * 3)
    assert api.post(f"{project}/retry").status_code == 422


def test_a_bug_does_not_stop_the_worker(api, start, progress, work, monkeypatch):
    def broken(*args):
        raise ZeroDivisionError

    monkeypatch.setattr(alignments, "align", broken)
    projects = [start(), start()]
    work()
    for project in projects:
        assert progress(project)[0] == "failed"
    error = api.get(f"{projects[0]}/progress").json()["steps"][0]["error"]
    assert error == "Something went wrong. Please try again."


def test_stopping(api, session, start, progress, work):
    waiting = start()
    api.post(f"{waiting}/stop")
    work()
    assert progress(waiting) == ("stopped", ["queued", "queued"])

    running = start()
    job = queue.claim(session, "tools")
    step = queue.start_next_step(session, job)
    api.post(f"{running}/stop")
    with pytest.raises(queue.ClaimLost):
        queue.finish_step(session, job, step, {}, None)
    api.post(f"{running}/retry")
    work()
    assert progress(running) == ("done", ["done", "done"])
    api.post(f"{running}/stop")
    assert progress(running)[0] == "done"


def test_too_many_waiting(api, session, start, monkeypatch):
    monkeypatch.setattr(queue, "MAX_WAITING", 1)
    start()
    response = api.post("/comparisons", json={"items": ITEMS})
    assert (response.status_code, "very busy" in response.text) == (503, True)
    # Happens by itself when a real request ends.
    session.rollback()
    assert len(api.get("/projects").json()) == 1


def test_nobody_fills_the_queue_alone(api, session, start, monkeypatch):
    monkeypatch.setattr(queue, "MAX_WAITING_PER_PERSON", 1)
    start()
    response = api.post("/comparisons", json={"items": ITEMS})
    assert (response.status_code, "1 tasks waiting" in response.text) == (503, True)


def test_many_workers_never_share_a_workflow(engine):
    """The only test with real, separate connections."""
    with Session(engine) as session:
        user = User(email="queue@example.com", name="Queue")
        session.add(user)
        session.commit()
        user_id = user.id
        project_ids = [
            session.scalar(
                text("INSERT INTO projects (user_id, title) VALUES (:id, 'x') RETURNING id"),
                {"id": user_id},
            )
            for _ in range(20)
        ]
        for project_id in project_ids:
            queue.add(session, project_id, [queue.PlannedStep("fasttree", {})])
    claimed = []

    def take():
        with Session(engine) as session:
            while job := queue.claim(session, "tools"):
                claimed.append(job.project_id)

    try:
        threads = [threading.Thread(target=take) for _ in range(5)]
        for thread in threads:
            thread.start()
        for thread in threads:
            thread.join()
        assert sorted(claimed) == sorted(project_ids)
    finally:
        with Session(engine) as session:
            session.delete(session.get_one(User, user_id))
            session.commit()


def test_old_answers_are_removed(session, start, work):
    start()
    work()
    session.execute(
        text(
            "UPDATE api_cache SET expires_at = now() - interval '1 day' WHERE tool_id = 'clustalo'"
        )
    )
    worker.cache.remove_expired(session)
    assert set(session.scalars(select(ApiCache.tool_id))) == {"fasttree"}


def test_a_missing_database_is_explained(api, monkeypatch):
    def fail(*args):
        raise OperationalError("SELECT 1", {}, Exception("gone"))

    monkeypatch.setattr(queue, "newest", fail)
    api_without_raising = TestClient(app, cookies=dict(api.cookies), raise_server_exceptions=False)
    project = api.post("/comparisons", json={"items": ITEMS}).json()["id"]
    response = api_without_raising.get(f"/projects/{project}/progress")
    assert (response.status_code, "busy" in response.json()["detail"]) == (503, True)
