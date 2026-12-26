import subprocess

import pytest

from app.tools import fasttree, program
from app.tools.errors import InvalidInput, ToolError
from tests.conftest import COW, HUMAN, pasted

CHIMPANZEE = HUMAN.replace("LLPLLALLALWGPDPAAA", "LLPLLVLLALWGPDPASA")
PIG = (
    "MALWTRLLPLLALLALWAPAPAQAFVNQHLCGSHLVEALYLVCGERGFFYTPKA"
    "RREAENPQAGAVELGGGLGGLQALALEGPPQKRGIVEQCCTSICSLYQLENYCN"
)


def test_insulin_tree_groups_the_closest_animals(compare, api):
    animals = [("Human", HUMAN), ("Pig", PIG), ("Chimp", CHIMPANZEE), ("Cow", COW)]
    project = compare(*(pasted(*animal) for animal in animals))
    run = api.get(f"{project}/results").json()["tree"]
    assert run["tool_version"].startswith("2.")

    # Four leaves leave one inner branch: human and chimp on one side, pig and cow on the other.
    tree = run["result"]["newick"]
    inner = tree[tree.rindex("(") + 1 : tree.index(")")]
    assert {leaf.split(":")[0] for leaf in inner.split(",")} in ({"0", "2"}, {"1", "3"})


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
