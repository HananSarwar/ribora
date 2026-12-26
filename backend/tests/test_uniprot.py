import httpx2
import pytest
from sqlalchemy import func, select, text

from app import sequences
from app.models import ApiCache, Sequence
from app.tools import uniprot as uniprot_tool
from app.tools.errors import InvalidInput, NotFound, ToolError, ToolUnavailable
from tests.conftest import INSULIN, pasted

OTHER = pasted("Mine", "MALW")


def test_insulin_is_saved_in_the_project(compare, uniprot, session):
    compare({"accession": " p01308 "}, OTHER)
    saved = session.scalars(select(Sequence).where(Sequence.source == "uniprot")).one()
    assert (saved.name, saved.species) == ("Insulin", "Human")
    assert (saved.residues, saved.accession) == ("MALWMRLLPL", "P01308")
    assert uniprot.requests[0].url.path == "/uniprotkb/P01308.json"


def test_parts_of_the_finished_protein():
    assert uniprot_tool.parse(INSULIN).parts == [
        {"name": "Insulin B chain", "start": 2, "end": 6},
        {"name": "Insulin A chain", "start": 8, "end": 10},
    ]


def test_bovine_is_shown_as_cow():
    organism = {"scientificName": "Bos taurus", "commonName": "Bovine"}
    assert uniprot_tool.parse(INSULIN | {"organism": organism}).species == "Cow"


def test_names_when_the_usual_ones_are_missing():
    entry = uniprot_tool.parse(
        INSULIN
        | {
            "organism": {"scientificName": "Cavia porcellus"},
            "proteinDescription": {"submissionNames": [{"fullName": {"value": "Insulin-like"}}]},
        }
    )
    assert (entry.name, entry.species) == ("Insulin-like", "Cavia porcellus")


def test_other_projects_use_the_saved_answer(compare, uniprot, session):
    compare({"accession": "P01308"}, OTHER)
    compare({"accession": "P01308"}, OTHER)
    assert len(uniprot.requests) == 1

    session.execute(text("UPDATE api_cache SET expires_at = now() - interval '1 day'"))
    compare({"accession": "P01308"}, OTHER)
    assert len(uniprot.requests) == 2


@pytest.mark.parametrize("accession", ["", "insulin", "P0130", "P01308/../x", "P01308-2"])
def test_a_wrong_id_is_refused(accession):
    with pytest.raises(InvalidInput, match="looks like P01308"):
        uniprot_tool.clean_accession(accession)


@pytest.mark.parametrize(
    ("answer", "expected"),
    [
        (httpx2.Response(404), NotFound),
        (httpx2.Response(200, json={"entryType": "Inactive"}), NotFound),
        (httpx2.Response(429), ToolUnavailable),
        (httpx2.Response(500), ToolUnavailable),
        (httpx2.ConnectTimeout("slow"), ToolUnavailable),
        (httpx2.Response(200, text="<html>"), ToolError),
        (httpx2.Response(200, json={"primaryAccession": "P01308"}), ToolError),
    ],
)
def test_uniprot_problems_are_explained_and_not_saved(
    session, uniprot, make_project, answer, expected
):
    uniprot.answer = answer
    client = httpx2.Client(transport=httpx2.MockTransport(uniprot))
    with pytest.raises(expected, match="UniProt"):
        sequences.fetch_all(session, client, make_project().id, [{"accession": "P01308"}], False)
    assert session.scalar(select(func.count()).select_from(ApiCache)) == 0


def test_an_old_id_for_the_same_protein(compare, api, uniprot):
    project = compare({"accession": "P01308"}, {"accession": "Q5EEX2"})
    step = api.get(f"{project}/progress").json()["steps"][0]
    assert "are the same protein" in step["error"]
