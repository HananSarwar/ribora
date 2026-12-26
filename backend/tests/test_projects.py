import httpx2
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import func, select, text

from app import queue, sequences, worker
from app.main import app
from app.models import Base, StepRun
from tests.conftest import pasted

ITEMS = [pasted("a", "MALWMRLLPL"), pasted("b", "MALWMRLLPK"), pasted("c", "MALWMRLLPR")]


@pytest.fixture
def stranger(api):
    client = TestClient(app)
    details = {"name": "Zain", "email": "zain@example.com", "password": "long enough"}
    client.post("/account", json=details)
    return client


def test_projects_belong_to_their_user(api, compare, stranger):
    project = compare(*ITEMS)
    assert stranger.get("/projects").json() == []
    # Not even that it exists.
    for method, path in [
        ("GET", "/progress"),
        ("GET", "/results"),
        ("GET", "/items"),
        ("GET", "/plan"),
        ("GET", "/report"),
        ("PUT", "/report"),
        ("POST", "/stop"),
        ("POST", "/retry"),
        ("POST", "/approve"),
        ("PATCH", ""),
        ("DELETE", ""),
    ]:
        body = {"title": "Mine now", "accessions": []}
        assert stranger.request(method, project + path, json=body).status_code == 404
    assert api.get(f"{project}/results").json()["project"]["title"] == "a, b and c"


def test_the_list_says_how_far_each_project_is(api, compare):
    def newest():
        project = api.get("/projects").json()[0]
        return tuple(project[key] for key in ("made_by", "status", "planning", "steps"))

    compare(*ITEMS)
    assert newest() == ("user", "done", False, 2)


def test_a_question_in_the_list(api):
    api.post("/questions", json={"question": "Compare insulin"})
    project = api.get("/projects").json()[0]
    assert (project["made_by"], project["planning"], project["steps"]) == ("ai", True, 0)


def test_a_project_without_work(api, session):
    session.execute(text("INSERT INTO projects (user_id, title) SELECT id, 'Empty' FROM users"))
    project = api.get("/projects").json()[0]
    assert (project["made_by"], project["status"], project["planning"]) == (None, None, False)


def test_renaming(api, compare):
    project = compare(*ITEMS)
    assert api.patch(project, json={"title": " Homework 1 "}).json()["title"] == "Homework 1"
    assert api.get("/projects").json()[0]["title"] == "Homework 1"
    assert api.patch(project, json={"title": " "}).status_code == 422


def test_deleting_removes_everything(api, compare, session):
    project = compare(*ITEMS)
    assert api.delete(project).status_code == 204
    assert api.get(f"{project}/results").status_code == 404
    kept = {"users", "logins", "tools", "api_cache"}
    for table in Base.metadata.sorted_tables:
        if table.name not in kept:
            assert session.scalar(select(func.count()).select_from(table)) == 0, table.name


def test_deleting_while_the_work_runs(api, session, uniprot, monkeypatch):
    project = api.post("/searches", json={"accession": "P01308"}).json()["id"]
    fetch_all = sequences.fetch_all

    def delete_first(*args):
        api.delete(f"/projects/{project}")
        return fetch_all(*args)

    monkeypatch.setattr(sequences, "fetch_all", delete_first)
    with httpx2.Client(transport=httpx2.MockTransport(uniprot)) as client:
        # Does not raise: the worker goes on with the next workflow.
        worker.run_job(session, client, queue.claim(session, "tools"))
    assert session.scalar(select(func.count()).select_from(StepRun)) == 0


def test_repeating_a_project(api, compare, stranger):
    first = compare(*ITEMS)
    first_id = first.split("/")[-1]
    results = api.get(f"{first}/results").json()
    assert (results["repeats_id"], results["repeated_by_id"]) == (None, None)
    assert results["made_by"] == "user"

    second = compare(*ITEMS, tool="mafft", repeats_id=first_id)
    results = api.get(f"{second}/results").json()
    assert results["repeats_id"] == first_id
    assert results["project"]["title"] == "a, b and c (my run)"

    # Doing it once more still compares with the first run.
    third = compare(*ITEMS, repeats_id=second.split("/")[-1])
    results = api.get(f"{third}/results").json()
    assert results["repeats_id"] == first_id
    assert results["project"]["title"] == "a, b and c (my run)"
    newest = api.get(f"{first}/results").json()["repeated_by_id"]
    assert newest in (second.split("/")[-1], third.split("/")[-1])

    body = {"items": ITEMS, "repeats_id": first_id}
    assert stranger.post("/comparisons", json=body).status_code == 404
    # My own run stays when the first one goes.
    assert api.delete(first).status_code == 204
    assert api.get(f"{third}/results").json()["repeats_id"] is None
