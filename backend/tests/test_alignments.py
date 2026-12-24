import subprocess
import uuid

import pytest
from sqlalchemy import func, select

from app.models import Sequence, StepRun
from app.tools import clustalo
from app.tools.errors import InvalidInput, ToolError, ToolUnavailable

# Real UniProt entries.
HUMAN = (
    "MALWMRLLPLLALLALWGPDPAAAFVNQHLCGSHLVEALYLVCGERGFFYTPKT"
    "RREAEDLQVGQVELGGGPGAGSLQPLALEGSLQKRGIVEQCCTSICSLYQLENYCN"
)
COW = (
    "MALWTRLRPLLALLALWPPPPARAFVNQHLCGSHLVEALYLVCGERGFFYTPKA"
    "RREVEGPQVGALELAGGPGAGGLEGPPQKRGIVEQCCASVCSLYQLENYCN"
)


@pytest.fixture
def project_url(url):
    return url.removesuffix("/sequences")


@pytest.fixture
def add(session, project_url):
    def add(species, residues, kind="protein"):
        row = Sequence(
            project_id=uuid.UUID(project_url.split("/")[-1]),
            name="Insulin",
            species=species,
            kind=kind,
            residues=residues,
            source="user",
        )
        session.add(row)
        session.flush()
        return str(row.id)

    return add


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


def test_rare_letters_survive():
    # U is selenocysteine, X an unknown letter.
    rows = clustalo.align("protein", ["MALWUXBZ", "MALWMRLL"])
    assert [row.replace("-", "") for row in rows] == ["MALWUXBZ", "MALWMRLL"]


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
    monkeypatch.setattr(clustalo, "_run", lambda *args, fasta: ">0\nMALW\n>1\nMALX\n")
    with pytest.raises(ToolError):
        clustalo.align("protein", ["MALW", "MALW"])
