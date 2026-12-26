import json

import httpx2
import pytest
from google import genai
from google.genai import types
from sqlalchemy import select, text

from app.config import get_settings
from app.models import AiCall
from app.tools import planner
from app.tools import uniprot as uniprot_tool
from tests.conftest import COW, HUMAN, entry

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
    "answer": "compare",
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


class FakeGemini:
    """Answers like the Gemini API."""

    def __init__(self):
        self.plan = PLAN
        self.finish_reason = "STOP"
        # An exception, or a status code and a reason.
        self.error = None
        # Set when the question itself is refused.
        self.blocked = False
        self.requests = []

    def __call__(self, request):
        self.requests.append(json.loads(request.content))
        if isinstance(self.error, Exception):
            raise self.error
        if self.error:
            code, reason = self.error
            body = {"error": {"code": code, "message": "No", "details": [{"reason": reason}]}}
            return httpx2.Response(code, json=body)
        usage = {"promptTokenCount": 1000, "candidatesTokenCount": 250, "thoughtsTokenCount": 50}
        if self.blocked:
            body = {"promptFeedback": {"blockReason": "SAFETY"}, "usageMetadata": usage}
            return httpx2.Response(200, json=body)
        text = self.plan if isinstance(self.plan, str) else json.dumps(self.plan)
        candidate = {
            "content": {"role": "model", "parts": [{"text": text}] if text else []},
            "finishReason": self.finish_reason,
        }
        return httpx2.Response(200, json={"candidates": [candidate], "usageMetadata": usage})


@pytest.fixture
def gemini(monkeypatch):
    fake = FakeGemini()

    def make_client(api_key, base_url):
        http_client = httpx2.Client(transport=httpx2.MockTransport(fake))
        options = types.HttpOptions(base_url=base_url, httpx_client=http_client)
        return genai.Client(api_key=api_key, http_options=options)

    monkeypatch.setattr(planner, "make_client", make_client)
    monkeypatch.setattr(get_settings(), "gemini_api_key", "test")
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


def test_from_question_to_results(api, ask, work, gemini):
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
def test_choices_that_do_not_fit_the_plan(api, ask, gemini, accessions, message):
    project = ask()
    response = approve(api, project, *accessions)
    assert response.status_code == 422
    assert message in response.json()["detail"]
    assert api.get(f"{project}/plan").json()["status"] == "draft"


def test_two_proteins_or_no_wish_for_a_tree(api, ask, work, gemini):
    project = ask()
    approve(api, project, "P01308", "P01317")
    steps = api.get(f"{project}/progress").json()["steps"]
    assert [step["tool_id"] for step in steps] == ["uniprot", "clustalo"]

    gemini.plan = PLAN | {"draw_tree": False, "aligner": "mafft"}
    project = ask("Without a tree please")
    approve(api, project, "P01308", "P01317", "P01326")
    steps = api.get(f"{project}/progress").json()["steps"]
    assert [step["tool_id"] for step in steps] == ["uniprot", "mafft"]


def test_a_question_we_cannot_plan(api, ask, gemini):
    gemini.plan = CANNOT
    project = ask("What is the weather?")
    answer = api.get(f"{project}/plan").json()
    assert (answer["plan"]["task"], answer["plan"]["message"]) == (
        "cannot",
        "Ask me about proteins.",
    )
    assert approve(api, project).status_code == 422


def test_searching_with_a_sequence_in_the_question(api, ask, work, gemini, library):
    gemini.plan = PLAN | {"answer": "search", "title": "A mystery", "proteins": []}
    question = f"Yeh sequence kis ka hai?\n{HUMAN[:60]}\n{HUMAN[60:105]}\n{HUMAN[105:]}\nBatao"
    project = ask(question)
    # The AI never sees the letters, and we search with exactly the ones we got.
    sent = gemini.requests[0]["contents"][0]["parts"][0]["text"]
    assert sent == "Yeh sequence kis ka hai?\n[SEQUENCE of 110 letters]\nBatao"
    plan = api.get(f"{project}/plan").json()["plan"]
    assert (plan["task"], plan["sequence"], plan["proteins"]) == ("search", HUMAN, [])

    assert approve(api, project).status_code == 204
    work()
    results = api.get(f"{project}/results").json()
    assert results["matches"]["result"]["hits"][0]["accession"] == "P01308"
    assert results["project"]["title"] == "A mystery"


def test_searching_with_a_protein(api, ask, work, gemini, library):
    gemini.plan = PLAN | {"answer": "search"}
    project = ask("What is similar to human insulin?")
    plan = api.get(f"{project}/plan").json()["plan"]
    assert [row["accession"] for row in plan["proteins"]] == ["P01308"]
    approve(api, project, "P01308")
    work()
    steps = api.get(f"{project}/progress").json()["steps"]
    assert [step["tool_id"] for step in steps] == ["uniprot", "blast", "uniprot"]


def test_two_sequences_in_the_question(api, ask, gemini):
    project = ask(f"Compare {HUMAN} with {COW}")
    assert "more than one sequence" in api.get(f"{project}/plan").json()["error"]
    assert gemini.requests == []


def test_what_we_send(ask, gemini):
    ask()
    request = gemini.requests[0]
    assert request["contents"][0]["parts"] == [{"text": QUESTION}]
    config = request["generationConfig"]
    assert config["responseJsonSchema"]["properties"]["answer"]["enum"] == [
        "compare",
        "search",
        "cannot",
    ]
    assert config["thinkingConfig"] == {"thinking_level": "LOW"}


def test_the_same_question_is_asked_once(ask, gemini, session):
    ask("Compare insulin")
    ask("  compare   INSULIN ")
    assert len(gemini.requests) == 1
    call = session.scalars(select(AiCall)).one()
    assert (call.input_tokens, call.output_tokens) == (1000, 300)


def test_practice_answers_are_not_used_for_the_real_ai(ask, gemini, monkeypatch):
    for address in ("http://practice-ai:9000", "https://generativelanguage.googleapis.com"):
        monkeypatch.setattr(get_settings(), "gemini_base_url", address)
        ask()
    assert len(gemini.requests) == 2


def test_the_daily_limit(api, ask, gemini, session, monkeypatch):
    monkeypatch.setattr(get_settings(), "ai_calls_per_day", 1)
    ask("First")
    project = ask("Second")
    assert "enough questions for today" in api.get(f"{project}/plan").json()["error"]
    assert len(gemini.requests) == 1

    session.execute(text("UPDATE ai_calls SET created_at = now() - interval '2 days'"))
    assert api.get(f"{ask('Third')}/plan").json()["status"] == "draft"


def test_the_limit_per_person(api, ask, gemini, session, monkeypatch):
    monkeypatch.setattr(get_settings(), "ai_calls_per_person", 1)
    ask("First")
    assert "limit" in api.get(f"{ask('Second')}/plan").json()["error"]
    # Questions of others do not count.
    session.execute(text("UPDATE ai_calls SET user_id = NULL"))
    assert api.get(f"{ask('Third')}/plan").json()["status"] == "draft"


def test_without_a_key(api, ask, gemini, monkeypatch):
    monkeypatch.setattr(get_settings(), "gemini_api_key", "")
    assert "not set up yet" in api.get(f"{ask()}/plan").json()["error"]
    assert gemini.requests == []


@pytest.mark.parametrize(
    ("error", "message"),
    [
        ((400, "API_KEY_INVALID"), "not set up correctly"),
        ((403, "PERMISSION_DENIED"), "not set up correctly"),
        ((400, "SOMETHING_ELSE"), "does not work right now"),
        ((404, "NO_SUCH_MODEL"), "does not work right now"),
        ((429, "RATE_LIMIT_EXCEEDED"), "busy"),
        ((503, "OVERLOADED"), "busy"),
        (httpx2.ConnectError("gone"), "could not reach"),
        (httpx2.ReadTimeout("slow"), "could not reach"),
    ],
)
def test_problems_with_gemini(api, ask, gemini, error, message):
    gemini.error = error
    answer = api.get(f"{ask()}/plan").json()
    assert (answer["status"], answer["plan"]) == ("failed", None)
    assert message in answer["error"]


@pytest.mark.parametrize(
    ("finish_reason", "plan", "message"),
    [
        ("SAFETY", "", "cannot help with this"),
        ("MAX_TOKENS", '{"answer": "pl', "could not read"),
        ("STOP", '{"answer": "maybe"}', "could not read"),
        ("STOP", "", "could not read"),
    ],
)
def test_answers_without_a_plan(api, ask, gemini, finish_reason, plan, message):
    gemini.finish_reason, gemini.plan = finish_reason, plan
    assert message in api.get(f"{ask()}/plan").json()["error"]


def test_a_question_that_is_refused(api, ask, gemini):
    gemini.blocked = True
    assert "cannot help with this" in api.get(f"{ask()}/plan").json()["error"]


def test_a_failed_plan_can_be_retried(api, ask, work, gemini):
    gemini.error = (503, "OVERLOADED")
    project = ask()
    gemini.error = None
    api.post(f"{project}/retry")
    work()
    assert api.get(f"{project}/plan").json()["status"] == "draft"


def test_not_enough_proteins_in_uniprot(api, ask, gemini, uniprot):
    del uniprot.found["Bos taurus"], uniprot.found["Mus musculus"], uniprot.found["Sus scrofa"]
    assert "does not have enough" in api.get(f"{ask()}/plan").json()["error"]


def test_a_project_without_a_question(api, compare):
    project = compare({"accession": "P01308"}, {"accession": "P01317"})
    assert api.get(f"{project}/plan").status_code == 404
    assert approve(api, project, "P01308").status_code == 422


@pytest.mark.parametrize("question", ["", "   ", "x" * 3001, "a\x00b"])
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
