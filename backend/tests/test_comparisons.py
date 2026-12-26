import httpx2
import pytest
from sqlalchemy import func, select

from app import comparisons, sequences
from app.models import Project
from app.tools.errors import InvalidInput
from tests.conftest import COW, HUMAN


def pasted(name, residues):
    return {"name": name, "residues": residues}


def compare(api, *items, **options):
    return api.post("/comparisons", json={"items": items, **options})


def count_projects(session):
    return session.scalar(select(func.count()).select_from(Project))


def test_uniprot_and_pasted_sequences_together(api):
    response = compare(
        api,
        {"accession": "P01308"},
        pasted("My cow", COW),
        pasted("My human", HUMAN),
        tool="mafft",
    )
    assert response.status_code == 201
    project = response.json()
    assert project["title"] == "Human, My cow and My human"
    results = api.get(f"/projects/{project['id']}/results").json()
    rows = results["alignment"]["result"]["rows"]
    assert [(row["species"], row["name"], row["accession"]) for row in rows] == [
        ("Human", "Insulin", "P01308"),
        (None, "My cow", None),
        (None, "My human", None),
    ]
    assert results["alignment"]["tool_id"] == "mafft"
    assert results["tree"]["result"]["newick"].endswith(";")


def test_two_sequences_have_no_tree(api):
    project = compare(api, pasted("a", "ACGTAC"), pasted("b", "ACGTTC"), title="Genes").json()
    assert project["title"] == "Genes"
    results = api.get(f"/projects/{project['id']}/results").json()
    assert results["alignment"]["settings"]["kind"] == "dna"
    assert results["tree"] is None


def test_long_lists_get_a_short_title(api):
    items = [pasted(name, "MALWMRLLPL") for name in "ABCDE"]
    assert compare(api, *items).json()["title"] == "A, B and 3 more"


@pytest.mark.parametrize(
    ("items", "message"),
    [
        ([], "at least two"),
        ([pasted("a", "MALW")], "at least two"),
        ([pasted("a", "MALW")] * 21, "at most 20"),
        ([pasted("a", "MALW"), pasted("b", "- \n")], "b has no letters"),
        ([pasted("a", "MALW"), pasted("b", "MA7W")], "b has a character that is not a letter: 7"),
        ([{"accession": "P01308"}, {"accession": "p01308"}], "only once"),
        ([pasted("a", "MALW"), {"accession": "nonsense"}], "not a UniProt ID"),
        ([pasted("a", "MALWMRLLPL"), pasted("b", "ACGT" * 10)], "cannot be compared"),
    ],
)
def test_a_comparison_that_fails_leaves_no_project(api, session, items, message):
    response = compare(api, *items)
    assert response.status_code == 422
    assert message in response.json()["detail"]
    assert count_projects(session) == 0


def test_uniprot_failing_halfway_leaves_no_project(api, session, uniprot):
    uniprot.answer = httpx2.Response(503)
    response = compare(api, pasted("a", "MALW"), {"accession": "P01308"})
    assert response.status_code == 503
    assert count_projects(session) == 0


def test_an_item_is_one_thing_or_the_other(api):
    both = {"accession": "P01308", **pasted("a", "MALW")}
    assert compare(api, both, both).status_code == 422


def test_pasted_text_is_tidied():
    row = sequences.clean([("Human", "malw-mr\n LL.PL*")])[0]
    assert (row.residues, row.kind) == ("MALWMRLLPL", "protein")
    with pytest.raises(InvalidInput):
        sequences.clean([("Human", "MA*LW")])


def test_kinds_are_guessed():
    def kinds(*texts, **options):
        return [row.kind for row in sequences.clean([("x", text) for text in texts], **options)]

    assert kinds("ACGTACGTNN", "ACGTTTACGTACGTACGTR") == ["dna", "dna"]
    assert kinds("ACGUACGU") == ["rna"]
    assert kinds("MALWMRLL", "GATTACA") == ["protein", "protein"]
    assert kinds("GATTACA", with_proteins=True) == ["protein"]
    assert kinds("MALWMRLL", "GATTACA" * 4) == ["protein", "dna"]


def test_two_proteins_of_one_species_are_named_after_the_protein():
    rows = [{"species": "Human", "name": name} for name in ("Hemoglobin", "Myoglobin")]
    assert comparisons._title(rows) == "Hemoglobin and Myoglobin"
