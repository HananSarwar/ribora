import subprocess

import pytest

from app.tools import clustalo, mafft, program
from app.tools.errors import InvalidInput, ToolError, ToolUnavailable
from tests.conftest import COW, HUMAN, pasted


@pytest.mark.parametrize(("tool", "version"), [("clustalo", "1.2"), ("mafft", "7.")])
def test_insulins_are_lined_up(compare, api, tool, version):
    project = compare(pasted("Human", HUMAN), pasted("Cow", COW), tool=tool)
    run = api.get(f"{project}/results").json()["alignment"]
    assert run["tool_id"] == tool
    assert run["tool_version"].startswith(version)
    rows = run["result"]["rows"]
    assert [row["name"] for row in rows] == ["Human", "Cow"]
    assert [row["aligned"].replace("-", "") for row in rows] == [HUMAN, COW]
    # Cow is 5 letters shorter, so the gaps make both rows equally long.
    assert [len(row["aligned"]) for row in rows] == [110, 110]


@pytest.mark.parametrize(
    ("order", "expected"),
    [("given", ["Human", "Far", "Near"]), ("similar", ["Human", "Near", "Far"])],
)
def test_order(compare, api, order, expected):
    items = [("Human", "MALWMRLLPL"), ("Far", "MAKWKRKLPK"), ("Near", "MALWMRLLPK")]
    project = compare(*(pasted(*item) for item in items), order=order)
    rows = api.get(f"{project}/results").json()["alignment"]["result"]["rows"]
    assert [row["name"] for row in rows] == expected


def test_the_same_work_is_done_once(compare, monkeypatch):
    items = [pasted("a", "MALWMRLLPL"), pasted("b", "MALWMRLLPK"), pasted("c", "MALWMRLLPR")]
    compare(*items)

    def refuse(*args):
        raise AssertionError("This should come from the cache")

    monkeypatch.setattr(clustalo, "align", refuse)
    monkeypatch.setattr(program, "run", refuse)
    compare(*items, title="Again, under other names")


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
    with pytest.raises(InvalidInput, match="at least two"):
        clustalo.align("protein", ["MA"])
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
