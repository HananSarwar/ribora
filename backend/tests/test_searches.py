import pytest
from sqlalchemy import func, select

from app.config import get_settings
from app.models import Project
from app.tools import blast
from app.tools.errors import InvalidInput, ToolUnavailable
from tests.conftest import COW, HUMAN, entry, pasted

# The start of the human insulin gene.
GENE = (
    "ATGGCCCTGTGGATGCGCCTCCTGCCCCTGCTGGCGCTGCTGGCCCTCTGGGGACCTGACCCAGCCGCAGCCTTTGTGAACCAACACCTG"
    "TGCGGCTCACACCTGGTGGAAGCTCTCTACCTAGTGTGCGGGGAACGAGGCTTCTTCTACACACCCAAGACCCGCCGGGAGGCAGAGGAC"
)


@pytest.fixture(autouse=True)
def facts(library, uniprot):
    text = "Lowers sugar (PubMed:1, PubMed:22). Made in the pancreas (By similarity)."
    function = {"commentType": "FUNCTION", "texts": [{"value": text}]}
    uniprot.answers = {
        "P01308": entry("P01308", residues=HUMAN),
        "P01317": entry("P01317", species="Bovine", residues=COW) | {"comments": [function]},
    }


@pytest.fixture
def search(api, work):
    """Search for one item, let the worker finish it and return the address of the project."""

    def search(item):
        response = api.post("/searches", json=item)
        assert response.status_code == 202, response.text
        work()
        return f"/projects/{response.json()['id']}"

    return search


def test_a_pasted_sequence(api, search):
    project = search(pasted("Mystery", COW))
    results = api.get(f"{project}/results").json()
    assert (results["status"], results["alignment"]) == ("done", None)
    assert results["project"]["title"] == "Similar to Mystery"
    matches = results["matches"]["result"]
    assert matches["query"] == {
        "name": "Mystery",
        "species": None,
        "accession": None,
        "kind": "protein",
        "letters": 105,
    }
    assert matches["searched_with"].endswith(", Swiss-Prot 2026_04")
    cow, human = matches["hits"]
    assert (cow["accession"], cow["name"], cow["species"]) == ("P01317", "Insulin", "Cow")
    assert (cow["identity"], cow["coverage"]) == (100, 100)
    assert (human["accession"], human["species"]) == ("P01308", "Human")
    assert human["identity"] == 80
    assert matches["function"] == {
        "accession": "P01317",
        "text": "Lowers sugar. Made in the pancreas (By similarity).",
    }
    steps = api.get(f"{project}/progress").json()["steps"]
    assert [step["tool_id"] for step in steps] == ["blast", "uniprot"]
    assert api.get(f"{project}/items").json() == [pasted("Mystery", COW)]


def test_a_uniprot_id(api, search):
    project = search({"accession": "p01308"})
    steps = api.get(f"{project}/progress").json()["steps"]
    assert [step["tool_id"] for step in steps] == ["uniprot", "blast", "uniprot"]
    matches = api.get(f"{project}/results").json()["matches"]["result"]
    assert (matches["query"]["name"], matches["query"]["species"]) == ("Insulin", "Human")
    assert matches["hits"][0]["accession"] == "P01308"
    assert api.get(f"{project}/items").json() == [{"accession": "P01308"}]


def test_nothing_is_similar(api, search):
    project = search(pasted("Odd", "WWWWWHHHHHWWWWWHHHHHWWWWWHHHHHWWWWW"))
    matches = api.get(f"{project}/results").json()["matches"]["result"]
    assert (matches["hits"], matches["function"]) == ([], None)


def test_an_entry_that_uniprot_has_merged(api, search, uniprot):
    del uniprot.answers["P01317"]
    project = search(pasted("Mystery", COW))
    hit = api.get(f"{project}/results").json()["matches"]["result"]["hits"][0]
    assert (hit["accession"], hit["species"]) == ("P01317", "Bos taurus")


@pytest.mark.parametrize(
    ("item", "message"),
    [
        (pasted("a", "MALW"), "at least 10 letters"),
        (pasted("a", "M" * 1501), "more than 1500 letters"),
        ({"accession": "nonsense"}, "not a UniProt ID"),
    ],
)
def test_wrong_input_is_refused_at_once(api, session, item, message):
    response = api.post("/searches", json=item)
    assert response.status_code == 422
    assert message in response.json()["detail"]
    session.rollback()  # Happens by itself when a real request ends.
    assert session.scalar(select(func.count()).select_from(Project)) == 0


@pytest.mark.parametrize(("kind", "gene"), [("dna", GENE), ("rna", GENE.replace("T", "U"))])
def test_genes_are_translated(kind, gene):
    assert blast.search(kind, gene)[0]["accession"] == "P01308"


def test_a_short_piece():
    assert blast.search("protein", "FVNQHLCGSHLVEAL")[0]["identity"] == 100


def test_limits():
    for length, message in [(9, "at least 10"), (1501, "too long")]:
        with pytest.raises(InvalidInput, match=message):
            blast.search("protein", "M" * length)


def test_the_library_is_not_ready(api, search, tmp_path, monkeypatch):
    monkeypatch.setattr(get_settings(), "blast_library", str(tmp_path))
    with pytest.raises(ToolUnavailable):
        blast.release()
    step = api.get(f"{search(pasted('a', COW))}/progress").json()["steps"][0]
    assert "not ready yet" in step["error"]
