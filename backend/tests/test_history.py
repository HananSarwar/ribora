import httpx2
import pytest
from fastapi.testclient import TestClient

from app.main import app
from tests.conftest import pasted

ITEMS = [pasted("a", "MALWMRLLPL"), pasted("b", "MALWMRLLPK"), pasted("c", "MALWMRLLPR")]


@pytest.fixture
def history(api):
    def history(**options):
        response = api.get("/history", params=options)
        assert response.status_code == 200, response.text
        return response.json()

    return history


def test_what_ran(compare, history):
    compare(*ITEMS, title="Homework", tool="mafft", order="similar")
    compare({"accession": "P01308"}, ITEMS[0], title="Insulin")
    events = [
        (event["project_title"], event["tool_id"], event["count"], event["order"])
        for event in history()
    ]
    # The newest first. In a test they all have the same time, so only compare what is there.
    assert sorted(events, key=str) == sorted(
        [
            ("Homework", "mafft", 3, "similar"),
            ("Homework", "fasttree", None, None),
            ("Insulin", "uniprot", 2, None),
            ("Insulin", "clustalo", 2, "given"),
        ],
        key=str,
    )
    assert {(event["run_by"], event["status"]) for event in history()} == {("user", "done")}


def test_filters(api, compare, history, uniprot, work):
    compare(*ITEMS)
    api.post("/questions", json={"question": "Compare insulin"})
    work()
    [plan] = history(show="ai")
    # Without a key for the AI this fails, which is what we need here.
    assert (plan["tool_id"], plan["status"], plan["question"]) == (
        "planner",
        "failed",
        "Compare insulin",
    )
    assert history(show="failed") == [plan]
    assert {event["tool_id"] for event in history(show="user")} == {"clustalo", "fasttree"}
    assert api.get("/history", params={"show": "nonsense"}).status_code == 422


def test_steps_that_did_not_finish_are_left_out(api, history, work, uniprot):
    api.post("/comparisons", json={"items": [{"accession": "P01308"}, *ITEMS]})
    assert history() == []
    uniprot.answer = httpx2.Response(503)
    work()
    assert [(event["tool_id"], event["error"] is not None) for event in history()] == [
        ("uniprot", True)
    ]


def test_matches_and_facts(api, history, work, library):
    api.post("/searches", json={"accession": "P01308"})
    work()
    events = {(event["tool_id"], event["is_facts"]) for event in history()}
    assert events == {("uniprot", False), ("blast", False), ("uniprot", True)}


def test_pages(compare, history):
    for _ in range(3):
        compare(*ITEMS)
    seen, after = [], {}
    while page := history(limit=4, **after):
        assert len(page) <= 4
        seen += [event["id"] for event in page]
        after = {"after": page[-1]["id"]}
    assert len(seen) == len(set(seen)) == 6


def test_others_see_nothing(compare):
    compare(*ITEMS)
    stranger = TestClient(app)
    details = {"name": "Zain", "email": "zain@example.com", "password": "long enough"}
    stranger.post("/account", json=details)
    assert stranger.get("/history").json() == []
