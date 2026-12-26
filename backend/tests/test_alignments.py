import subprocess
import uuid

import pytest
from sqlalchemy import func, select

from app.models import StepRun
from app.tools import clustalo, mafft, program
from app.tools.errors import InvalidInput, ToolError, ToolUnavailable
from tests.conftest import COW, HUMAN


def align(api, project_url, *ids):
    return api.post(f"{project_url}/alignments", json={"sequence_ids": ids})


def test_insulins_are_lined_up_and_saved(api, project_url, add):
    cow, human = add("Cow", COW), add("Human", HUMAN)
    response = align(api, project_url, human, cow)
    assert response.status_code == 201
    run = response.json()
    rows = run["result"]["rows"]
    assert [row["species"] for row in rows] == ["Human", "Cow"]
    assert [row["aligned"].replace("-", "") for row in rows] == [HUMAN, COW]
    # Cow is 5 letters shorter, so the gaps make both rows equally long.
    assert [len(row["aligned"]) for row in rows] == [110, 110]
    assert (run["status"], run["run_by"], run["tool_id"]) == ("done", "user", "clustalo")
    assert run["tool_version"].startswith("1.2")
    assert api.get(f"{project_url}/runs/{run['id']}").json() == run


def test_choices_that_cannot_be_compared(api, project_url, add, session):
    human, dna = add("Human", HUMAN), add("Human", "ATGGCC", kind="dna")
    for ids, message in [
        ([], "at least two"),
        ([human], "at least two"),
        ([human, human], "only once"),
        ([human, dna], "cannot be compared"),
        ([human, str(uuid.uuid4())], "not in this project"),
    ]:
        response = align(api, project_url, *ids)
        assert response.status_code == 422
        assert message in response.json()["detail"]
    assert session.scalar(select(func.count()).select_from(StepRun)) == 0


def test_a_run_is_hidden_from_other_projects(api, project_url, add):
    run = align(api, project_url, add("Human", HUMAN), add("Cow", COW)).json()
    other = api.post("/projects", json={"title": "Other"}).json()
    assert api.get(f"/projects/{other['id']}/runs/{run['id']}").status_code == 404


def test_mafft_lines_them_up_too(api, project_url, add):
    body = {"sequence_ids": [add("Human", HUMAN), add("Cow", COW)], "tool": "mafft"}
    run = api.post(f"{project_url}/alignments", json=body).json()
    assert run["tool_id"] == "mafft"
    assert run["tool_version"].startswith("7.")
    assert [len(row["aligned"]) for row in run["result"]["rows"]] == [110, 110]
    assert api.get(f"{project_url}/results").json()["alignment"] == run


def test_most_similar_first(api, project_url, add):
    rows = [("Human", "MALWMRLLPL"), ("Far", "MAKWKRKLPK"), ("Near", "MALWMRLLPK")]
    ids = [add(*row) for row in rows]
    for order, expected in [
        ("given", ["Human", "Far", "Near"]),
        ("similar", ["Human", "Near", "Far"]),
    ]:
        body = {"sequence_ids": ids, "order": order}
        run = api.post(f"{project_url}/alignments", json=body).json()
        assert [row["species"] for row in run["result"]["rows"]] == expected


@pytest.mark.parametrize("tool", [clustalo, mafft])
def test_rare_letters_survive(tool):
    # U is selenocysteine, O pyrrolysine, X an unknown letter, R in DNA means A or G.
    for kind, first, second in [
        ("protein", "MALWUXBZOJ", "MALWMRLL"),
        ("dna", "ACGTNRYACGT", "ACGTACGT"),
        ("rna", "ACGUNRYACGU", "ACGUACGU"),
    ]:
        rows = tool.align(kind, [first, second])
        assert [row.replace("-", "") for row in rows] == [first, second]


def test_limits():
    with pytest.raises(InvalidInput, match="at most 20 sequences"):
        clustalo.align("protein", ["MA"] * 21)
    with pytest.raises(InvalidInput, match="at most 1500 letters"):
        clustalo.align("protein", ["MA", "M" * 1501])


@pytest.mark.parametrize(
    ("failure", "expected"),
    [
        (FileNotFoundError(), ToolUnavailable),
        (subprocess.TimeoutExpired("clustalo", 60), ToolUnavailable),
        (subprocess.CalledProcessError(1, "clustalo"), ToolError),
    ],
)
def test_clustalo_problems(monkeypatch, failure, expected):
    def fail(*args, **kwargs):
        raise failure

    monkeypatch.setattr(subprocess, "run", fail)
    with pytest.raises(expected):
        clustalo.align("protein", ["MALW", "MALW"])


def test_an_answer_with_changed_letters_is_refused(monkeypatch):
    answer = subprocess.CompletedProcess([], 0, stdout=">0\nMALW\n>1\nMALX\n")
    monkeypatch.setattr(program, "run", lambda *args: answer)
    with pytest.raises(ToolError):
        clustalo.align("protein", ["MALW", "MALW"])
