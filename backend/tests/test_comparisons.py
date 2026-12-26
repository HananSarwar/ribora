import pytest
from sqlalchemy import func, select, text

from app import sequences
from app.models import Project
from app.tools.errors import InvalidInput
from tests.conftest import COW, HUMAN, INSULIN, pasted


def test_uniprot_and_pasted_sequences_together(compare, api):
    items = [{"accession": "P01308"}, pasted("My cow", COW), pasted("My human", HUMAN)]
    project = compare(*items, tool="mafft")
    results = api.get(f"{project}/results").json()
    assert results["status"] == "done"
    assert results["project"]["title"] == "Human, My cow and My human"
    rows = results["alignment"]["result"]["rows"]
    assert [(row["species"], row["name"], row["accession"]) for row in rows] == [
        ("Human", "Insulin", "P01308"),
        (None, "My cow", None),
        (None, "My human", None),
    ]
    assert results["tree"]["result"]["newick"].endswith(";")
    assert api.get(f"{project}/items").json() == items


def test_two_sequences_have_no_tree(compare, api):
    items = [pasted("a", "ACGTAC"), pasted("b", "ACGTTC")]
    project = compare(*items, title="Genes")
    results = api.get(f"{project}/results").json()
    assert results["project"]["title"] == "Genes"
    assert results["alignment"]["settings"]["kind"] == "dna"
    assert results["tree"] is None
    assert api.get(f"{project}/items").json() == items


@pytest.mark.parametrize(
    ("items", "message"),
    [
        ([], "at least two"),
        ([pasted("a", "MALW")], "at least two"),
        ([pasted("a", "MALW")] * 21, "at most 20"),
        ([pasted("a", "MALW"), pasted("b", "- \n")], "b has no letters"),
        ([pasted("a", "MALW"), pasted("b", "MA7W")], "b has a character that is not a letter: 7"),
        ([pasted("a", "MALW"), pasted("b", "M" * 1501)], "b has more than 1500 letters"),
        ([{"accession": "P01308"}, {"accession": "p01308"}], "only once"),
        ([pasted("a", "MALW"), {"accession": "nonsense"}], "not a UniProt ID"),
        ([pasted("a", "MALWMRLLPL"), pasted("b", "ACGT" * 10)], "cannot be compared"),
        ([{"accession": "P01308"}, pasted("b", "ACGT" * 10)], "cannot be compared"),
    ],
)
def test_wrong_input_is_refused_at_once(api, session, items, message):
    response = api.post("/comparisons", json={"items": items})
    assert response.status_code == 422
    assert message in response.json()["detail"]
    assert session.scalar(select(func.count()).select_from(Project)) == 0


@pytest.mark.parametrize(
    "item", [{"accession": "P01308", **pasted("a", "MALW")}, pasted("a\x00", "MALW"), {}]
)
def test_items_of_the_wrong_shape(api, item):
    assert api.post("/comparisons", json={"items": [item, item]}).status_code == 422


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


def test_titles():
    assert sequences.list_names(["A", "B"]) == "A and B"
    assert sequences.list_names(["A", "B", "C"]) == "A, B and C"
    assert sequences.list_names(["A", "B", "C", "D", "E"]) == "A, B and 3 more"


def test_two_proteins_of_one_species_are_named_after_the_protein(compare, api, uniprot):
    uniprot.answers["P02144"] = INSULIN | {
        "primaryAccession": "P02144",
        "proteinDescription": {"recommendedName": {"fullName": {"value": "Myoglobin"}}},
    }
    project = compare({"accession": "P01308"}, {"accession": "P02144"})
    assert api.get(f"{project}/results").json()["project"]["title"] == "Insulin and Myoglobin"


def test_projects_come_in_pages(api, session):
    api.get("/projects")  # Creates the demo user.
    session.execute(
        text(
            "INSERT INTO projects (user_id, title, created_at)"
            " SELECT id, 'P' || n, now() - make_interval(mins => n / 2)"
            " FROM users, generate_series(1, 5) n"
        )
    )
    titles, after = [], {}
    while page := api.get("/projects", params={"limit": 2, **after}).json():
        assert len(page) <= 2
        titles += [project["title"] for project in page]
        after = {"after": page[-1]["id"]}
    assert sorted(titles) == ["P1", "P2", "P3", "P4", "P5"]
    assert (titles[0], titles[-2:]) == ("P1", titles[3:])


@pytest.mark.parametrize("what", ["progress", "results", "items"])
def test_projects_that_cannot_be_opened(api, session, compare, what):
    assert api.get(f"/projects/00000000-0000-0000-0000-000000000000/{what}").status_code == 404
    project = compare(pasted("a", "MALW"), pasted("b", "MALW"))
    assert api.get(f"{project}/{what}").status_code == 200
    session.execute(text("UPDATE users SET email = 'someone@example.com'"))
    assert api.get(f"{project}/{what}").status_code == 404
