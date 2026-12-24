import httpx2
import pytest
from sqlalchemy import text

from app.tools import uniprot as uniprot_tool
from tests.conftest import INSULIN


def add(api, url, accession="P01308"):
    return api.post(f"{url}/uniprot", json={"accession": accession})


def test_insulin_is_saved_in_the_project(api, url, uniprot):
    response = add(api, url, " p01308 ")
    assert response.status_code == 200
    saved = response.json()
    assert saved["name"] == "Insulin"
    assert saved["species"] == "Human"
    assert saved["residues"] == "MALWMRLLPL"
    assert saved["accession"] == "P01308"
    assert api.get(url).json() == [saved]
    assert uniprot.requests[0].url.path == "/uniprotkb/P01308.json"


def test_parts_of_the_finished_protein():
    assert uniprot_tool.parse(INSULIN).parts == [
        {"name": "Insulin B chain", "start": 2, "end": 6},
        {"name": "Insulin A chain", "start": 8, "end": 10},
    ]


def test_bovine_is_shown_as_cow():
    organism = {"scientificName": "Bos taurus", "commonName": "Bovine"}
    assert uniprot_tool.parse(INSULIN | {"organism": organism}).species == "Cow"


def test_asking_again_uses_the_saved_answer(api, url, uniprot):
    assert add(api, url).json() == add(api, url).json()
    assert len(uniprot.requests) == 1
    assert len(api.get(url).json()) == 1


def test_an_old_saved_answer_is_fetched_again(api, url, uniprot, session):
    add(api, url)
    session.execute(text("UPDATE api_cache SET expires_at = now() - interval '1 day'"))
    assert add(api, url).status_code == 200
    assert len(uniprot.requests) == 2


@pytest.mark.parametrize("accession", ["", "insulin", "P0130", "P01308/../x", "P01308-2"])
def test_a_wrong_id_never_reaches_uniprot(api, url, uniprot, accession):
    response = add(api, url, accession)
    assert response.status_code == 422
    assert "looks like P01308" in response.json()["detail"]
    assert uniprot.requests == []


@pytest.mark.parametrize(
    ("answer", "status"),
    [
        (httpx2.Response(404), 404),
        (httpx2.Response(200, json={"entryType": "Inactive", "primaryAccession": "P01308"}), 404),
        (httpx2.Response(429), 503),
        (httpx2.Response(500), 503),
        (httpx2.ConnectTimeout("slow"), 503),
        (httpx2.Response(200, text="<html>"), 502),
        (httpx2.Response(200, json={"primaryAccession": "P01308"}), 502),
    ],
)
def test_uniprot_problems_are_explained_and_not_saved(api, url, uniprot, answer, status):
    uniprot.answer = answer
    response = add(api, url)
    assert response.status_code == status
    assert "UniProt" in response.json()["detail"]
    assert api.get(url).json() == []

    uniprot.answer = httpx2.Response(200, json=INSULIN)
    assert add(api, url).status_code == 200


def test_names_when_the_usual_ones_are_missing(api, url, uniprot):
    uniprot.answer = httpx2.Response(
        200,
        json=INSULIN
        | {
            "organism": {"scientificName": "Cavia porcellus"},
            "proteinDescription": {"submissionNames": [{"fullName": {"value": "Insulin-like"}}]},
        },
    )
    saved = add(api, url).json()
    assert (saved["name"], saved["species"]) == ("Insulin-like", "Cavia porcellus")


def test_unknown_project(api, uniprot):
    url = "/projects/00000000-0000-0000-0000-000000000000/sequences"
    assert add(api, url).status_code == 404
    assert uniprot.requests == []


def test_another_users_project_is_hidden(api, url, session):
    session.execute(text("UPDATE users SET email = 'someone@example.com'"))
    assert api.get(url).status_code == 404
