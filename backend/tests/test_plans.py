import json

import anthropic
import httpx2
import pytest
from sqlalchemy import select, text

from app.config import get_settings
from app.models import AiCall
from app.tools import planner
from app.tools import uniprot as uniprot_tool
from tests.conftest import entry

QUESTION = "Compare insulin in human, cow and mouse"


def protein(species, scientific_name, gene="INS", chosen=True, name="Insulin"):
    return {
        "protein": name,
        "gene": gene,
        "species": species,
        "scientific_name": scientific_name,
        "chosen": chosen,
    }


PLAN = {
    "answer": "plan",
    "title": "Insulin in mammals",
    "message": "This shows which letters changed.",
    "proteins": [
        protein("Human", "Homo sapiens", chosen=False),
        protein("Cow", "Bos taurus"),
        protein("Mouse", "Mus musculus", gene="Ins2"),
        protein("Pig", "Sus scrofa", chosen=False),
        protein("Unicorn", "Equus magicus"),
    ],
    "aligner": "clustalo",
    "draw_tree": True,
}
CANNOT = PLAN | {"answer": "cannot", "message": "Ask me about proteins.", "proteins": []}


class FakeClaude:
    """Answers like the Claude API."""

    def __init__(self):
        self.plan = PLAN
        self.stop_reason = "end_turn"
        self.error = None
        self.requests = []

    def __call__(self, request):
        self.requests.append(json.loads(request.content))
        if isinstance(self.error, Exception):
            raise self.error
        if self.error:
            body = {"type": "error", "error": {"type": "error", "message": "No"}}
            return httpx2.Response(self.error, json=body)
        reply = self.plan if isinstance(self.plan, str) else json.dumps(self.plan)
        return httpx2.Response(
            200,
            json={
                "id": "msg_1",
                "type": "message",
                "role": "assistant",
                "model": planner.MODEL,
                "content": [{"type": "text", "text": reply}] if reply else [],
                "stop_reason": self.stop_reason,
                "stop_sequence": None,
                "usage": {"input_tokens": 1000, "output_tokens": 300},
            },
        )


@pytest.fixture
def claude(monkeypatch):
    fake = FakeClaude()

    def make_client(api_key, base_url):
        transport = httpx2.MockTransport(fake)
        http_client = anthropic.DefaultHttpxClient(transport=transport)
        return anthropic.Anthropic(api_key=api_key, http_client=http_client, max_retries=0)

    monkeypatch.setattr(planner, "make_client", make_client)
    monkeypatch.setattr(get_settings(), "anthropic_api_key", "test")
    return fake


@pytest.fixture(autouse=True)
def animals(uniprot):
    for accession, species, scientific_name in [
        ("P01308", "Human", "Homo sapiens"),
        ("P01317", "Cow", "Bos taurus"),
        ("P01326", "Mouse", "Mus musculus"),
        ("P01315", "Pig", "Sus scrofa"),
    ]:
        uniprot.answers[accession] = uniprot.found[scientific_name] = entry(
            accession, species=species
        )


@pytest.fixture
def ask(api, work):
    """Ask a question, let the worker answer it and return the address of the project."""

    def ask(question=QUESTION):
        response = api.post("/questions", json={"question": question})
        assert response.status_code == 202
        work()
        return f"/projects/{response.json()['id']}"

    return ask


def approve(api, project, *accessions):
    return api.post(f"{project}/approve", json={"accessions": accessions})


def test_from_question_to_results(api, ask, work, claude):
    project = ask()
    answer = api.get(f"{project}/plan").json()
    assert (answer["question"], answer["status"]) == (QUESTION, "draft")
    assert answer["project"]["title"] == "Insulin in mammals"
    plan = answer["plan"]
    assert [(row["accession"], row["species"], row["chosen"]) for row in plan["proteins"]] == [
        # The reference always takes part.
        ("P01308", "Human", True),
        ("P01317", "Cow", True),
        ("P01326", "Mouse", True),
        ("P01315", "Pig", False),
    ]
    assert plan["missing"] == ["Insulin (Unicorn)"]
    # Nothing ran yet.
    progress = api.get(f"{project}/progress").json()
    assert (progress["planning"], progress["steps"]) == (True, [])

    # The order does not matter, the plan decides it.
    assert approve(api, project, "P01315", "P01308", "P01326").status_code == 204
    progress = api.get(f"{project}/progress").json()
    assert (progress["planning"], progress["status"]) == (False, "queued")
    assert [step["tool_id"] for step in progress["steps"]] == ["uniprot", "clustalo", "fasttree"]
    work()
    results = api.get(f"{project}/results").json()
    rows = results["alignment"]["result"]["rows"]
    assert [row["accession"] for row in rows] == ["P01308", "P01326", "P01315"]
    assert results["tree"] is not None
    assert results["project"]["title"] == "Insulin in mammals"
    assert api.get(f"{project}/items").json()[0] == {"accession": "P01308"}
    assert approve(api, project, "P01308", "P01317").status_code == 422


@pytest.mark.parametrize(
    ("accessions", "message"),
    [
        ([], "always takes part"),
        (["P01317", "P01326"], "always takes part"),
        (["P01308"], "at least two"),
        (["P01308", "Q99999"], "not in the plan"),
    ],
)
def test_choices_that_do_not_fit_the_plan(api, ask, claude, accessions, message):
    project = ask()
    response = approve(api, project, *accessions)
    assert response.status_code == 422
    assert message in response.json()["detail"]
    assert api.get(f"{project}/plan").json()["status"] == "draft"


def test_two_proteins_or_no_wish_for_a_tree(api, ask, work, claude):
    project = ask()
    approve(api, project, "P01308", "P01317")
    steps = api.get(f"{project}/progress").json()["steps"]
    assert [step["tool_id"] for step in steps] == ["uniprot", "clustalo"]

    claude.plan = PLAN | {"draw_tree": False, "aligner": "mafft"}
    project = ask("Without a tree please")
    approve(api, project, "P01308", "P01317", "P01326")
    steps = api.get(f"{project}/progress").json()["steps"]
    assert [step["tool_id"] for step in steps] == ["uniprot", "mafft"]


def test_a_question_we_cannot_plan(api, ask, claude):
    claude.plan = CANNOT
    project = ask("What is the weather?")
    answer = api.get(f"{project}/plan").json()
    assert (answer["plan"]["possible"], answer["plan"]["message"]) == (
        False,
        "Ask me about proteins.",
    )
    assert approve(api, project).status_code == 422


def test_what_we_send(ask, claude):
    ask()
    request = claude.requests[0]
    assert request["messages"] == [{"role": "user", "content": QUESTION}]
    assert request["output_config"]["format"]["type"] == "json_schema"
    assert request["output_config"]["effort"] == "low"


def test_the_same_question_is_paid_once(ask, claude, session):
    ask("Compare insulin")
    ask("  compare   INSULIN ")
    assert len(claude.requests) == 1
    call = session.scalars(select(AiCall)).one()
    assert (call.input_tokens, call.output_tokens) == (1000, 300)


def test_practice_answers_are_not_used_for_the_real_ai(ask, claude, monkeypatch):
    for address in ("http://practice-ai:9000", "https://api.anthropic.com"):
        monkeypatch.setattr(get_settings(), "anthropic_base_url", address)
        ask()
    assert len(claude.requests) == 2


def test_the_daily_limit(api, ask, claude, session, monkeypatch):
    monkeypatch.setattr(get_settings(), "ai_calls_per_day", 1)
    ask("First")
    project = ask("Second")
    assert "enough questions for today" in api.get(f"{project}/plan").json()["error"]
    assert len(claude.requests) == 1

    session.execute(text("UPDATE ai_calls SET created_at = now() - interval '2 days'"))
    assert api.get(f"{ask('Third')}/plan").json()["status"] == "draft"


def test_without_a_key(api, ask, claude, monkeypatch):
    monkeypatch.setattr(get_settings(), "anthropic_api_key", "")
    assert "not set up yet" in api.get(f"{ask()}/plan").json()["error"]
    assert claude.requests == []


@pytest.mark.parametrize(
    ("error", "message"),
    [
        (401, "not set up correctly"),
        (403, "not set up correctly"),
        (400, "does not work right now"),
        (402, "does not work right now"),
        (429, "busy"),
        (500, "busy"),
        (529, "busy"),
        (httpx2.ConnectError("gone"), "could not reach"),
        (httpx2.ReadTimeout("slow"), "could not reach"),
    ],
)
def test_problems_with_claude(api, ask, claude, error, message):
    claude.error = error
    answer = api.get(f"{ask()}/plan").json()
    assert (answer["status"], answer["plan"]) == ("failed", None)
    assert message in answer["error"]


@pytest.mark.parametrize(
    ("stop_reason", "plan", "message"),
    [
        ("refusal", "", "cannot help with this"),
        ("max_tokens", '{"answer": "pl', "could not read"),
        ("schema_enforcement_failed", "", "could not read"),
        ("end_turn", '{"answer": "maybe"}', "could not read"),
        ("end_turn", "", "could not read"),
    ],
)
def test_answers_without_a_plan(api, ask, claude, stop_reason, plan, message):
    claude.stop_reason, claude.plan = stop_reason, plan
    assert message in api.get(f"{ask()}/plan").json()["error"]


def test_a_failed_plan_can_be_retried(api, ask, work, claude):
    claude.error = 529
    project = ask()
    claude.error = None
    api.post(f"{project}/retry")
    work()
    assert api.get(f"{project}/plan").json()["status"] == "draft"


def test_not_enough_proteins_in_uniprot(api, ask, claude, uniprot):
    del uniprot.found["Bos taurus"], uniprot.found["Mus musculus"], uniprot.found["Sus scrofa"]
    assert "does not have enough" in api.get(f"{ask()}/plan").json()["error"]


def test_a_project_without_a_question(api, compare):
    project = compare({"accession": "P01308"}, {"accession": "P01317"})
    assert api.get(f"{project}/plan").status_code == 404
    assert approve(api, project, "P01308").status_code == 422


@pytest.mark.parametrize("question", ["", "   ", "x" * 1001, "a\x00b"])
def test_questions_of_the_wrong_shape(api, question):
    assert api.post("/questions", json={"question": question}).status_code == 422


def test_finding_a_protein(uniprot):
    def find(gene, name):
        with httpx2.Client(transport=httpx2.MockTransport(uniprot)) as client:
            return uniprot_tool.find(client, gene, name, "Gallus gallus")

    # Chicken cytochrome c has another symbol. Its name leads to it, past a relative.
    uniprot.found = {
        'protein_name:"Cytochrome c"': entry("P67881", "Cytochrome c"),
        'protein_name:"Cytochrome': entry("P18946", "Cytochrome b"),
    }
    assert find("CYCS", "Cytochrome c") == {"accession": "P67881", "length": 10}
    assert find("CYTB", "Cytochrome d") is None

    find('x" OR organism_name:"Homo', "Insulin")
    query = uniprot.requests[-1].url.params["query"]
    assert query == 'gene_exact:"x  OR organism_name  Homo" AND organism_name:"Gallus gallus"'
