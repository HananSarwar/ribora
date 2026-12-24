import subprocess
import uuid

import pytest
from sqlalchemy import select

from app.models import StepRun, WorkflowStep
from app.tools import fasttree, program
from app.tools.errors import InvalidInput, ToolError
from tests.conftest import COW, HUMAN

CHIMPANZEE = HUMAN.replace("LLPLLALLALWGPDPAAA", "LLPLLVLLALWGPDPASA")
PIG = (
    "MALWTRLLPLLALLALWAPAPAQAFVNQHLCGSHLVEALYLVCGERGFFYTPKA"
    "RREAENPQAGAVELGGGLGGLQALALEGPPQKRGIVEQCCTSICSLYQLENYCN"
)


@pytest.fixture
def align(api, project_url):
    def align(*ids):
        return api.post(f"{project_url}/alignments", json={"sequence_ids": ids}).json()

    return align


def draw(api, project_url, run_id):
    return api.post(f"{project_url}/trees", json={"alignment_run_id": run_id})


def test_insulin_tree_groups_the_closest_animals(api, project_url, add, align, session):
    alignment = align(
        add("Human", HUMAN), add("Pig", PIG), add("Chimp", CHIMPANZEE), add("Cow", COW)
    )
    response = draw(api, project_url, alignment["id"])
    assert response.status_code == 200
    run = response.json()
    assert (run["status"], run["tool_id"]) == ("done", "fasttree")
    assert run["tool_version"].startswith("2.")
    assert [leaf["species"] for leaf in run["result"]["leaves"]] == ["Human", "Pig", "Chimp", "Cow"]

    # Four leaves leave one inner branch: human and chimp on one side, pig and cow on the other.
    tree = run["result"]["newick"]
    inner = tree[tree.rindex("(") + 1 : tree.index(")")]
    assert {leaf.split(":")[0] for leaf in inner.split(",")} in ({"0", "2"}, {"1", "3"})

    first, second = session.scalars(select(WorkflowStep).order_by(WorkflowStep.step_no))
    assert second.input_step_id == first.id
    assert api.get(f"{project_url}/runs/{run['id']}").json() == run


def test_asking_again_returns_the_same_tree(api, project_url, add, align):
    alignment = align(add("Human", HUMAN), add("Pig", PIG), add("Cow", COW))
    first = draw(api, project_url, alignment["id"]).json()
    assert draw(api, project_url, alignment["id"]).json() == first


def test_requests_that_cannot_give_a_tree(api, project_url, add, align):
    human, pig, cow = add("Human", HUMAN), add("Pig", PIG), add("Cow", COW)
    response = draw(api, project_url, align(human, cow)["id"])
    assert (response.status_code, "at least three" in response.text) == (422, True)

    tree = draw(api, project_url, align(human, pig, cow)["id"]).json()
    response = draw(api, project_url, tree["id"])
    assert (response.status_code, "finished alignment" in response.text) == (422, True)

    assert draw(api, project_url, str(uuid.uuid4())).status_code == 404


def test_alignment_saved_before_kind_was_recorded(api, project_url, add, align, session):
    alignment = align(add("Human", HUMAN), add("Pig", PIG), add("Cow", COW))
    session.get_one(StepRun, uuid.UUID(alignment["id"])).settings = {}
    session.flush()
    assert draw(api, project_url, alignment["id"]).status_code == 200


def test_another_projects_alignment_is_hidden(api, project_url, add, align):
    alignment = align(add("Human", HUMAN), add("Pig", PIG), add("Cow", COW))
    other = api.post("/projects", json={"title": "Other"}).json()
    assert draw(api, f"/projects/{other['id']}", alignment["id"]).status_code == 404


@pytest.mark.parametrize("kind", ["dna", "rna"])
def test_dna_and_rna(kind):
    rows = ["ATGGCCAAT", "ATGGACAAT", "ATCGACA-T"]
    if kind == "rna":
        rows = [row.replace("T", "U") for row in rows]
    assert fasttree.draw(kind, rows).endswith(";")


def test_identical_sequences():
    assert fasttree.draw("protein", ["MALW"] * 3) == "(0:0.0,1:0.0,2:0.0);"


def test_limits():
    with pytest.raises(InvalidInput):
        fasttree.draw("protein", ["MALW", "MALW"])


@pytest.mark.parametrize(
    "answer", ["", "(0:0.1,1:0.1);", "(0:0.1,1:0.1,1:0.1);", "(0:0.1,1:0.1,2:"]
)
def test_a_broken_tree_is_refused(monkeypatch, answer):
    result = subprocess.CompletedProcess([], 0, stdout=answer)
    monkeypatch.setattr(program, "run", lambda *args: result)
    with pytest.raises(ToolError):
        fasttree.draw("protein", ["MALW"] * 3)


def test_results_screen(api, project_url, add, align):
    empty = api.get(f"{project_url}/results").json()
    assert empty["project"]["title"] == "Insulin in mammals"
    assert (empty["alignment"], empty["tree"]) == (None, None)

    alignment = align(add("Human", HUMAN), add("Pig", PIG), add("Cow", COW))
    tree = draw(api, project_url, alignment["id"]).json()
    results = api.get(f"{project_url}/results").json()
    assert (results["alignment"], results["tree"]) == (alignment, tree)
