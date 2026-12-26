import subprocess
from pathlib import Path

import httpx2
import pytest
from alembic import command
from alembic.config import Config
from argon2 import PasswordHasher
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, make_url, text
from sqlalchemy.orm import Session

from app import accounts, queue, worker
from app.config import get_settings
from app.db import get_session
from app.main import app
from app.models import Project, User
from app.tools import blast

TEST_DB = "ribora_test"

# Real UniProt entries.
HUMAN = (
    "MALWMRLLPLLALLALWGPDPAAAFVNQHLCGSHLVEALYLVCGERGFFYTPKT"
    "RREAEDLQVGQVELGGGPGAGSLQPLALEGSLQKRGIVEQCCTSICSLYQLENYCN"
)
COW = (
    "MALWTRLRPLLALLALWPPPPARAFVNQHLCGSHLVEALYLVCGERGFFYTPKA"
    "RREVEGPQVGALELAGGPGAGGLEGPPQKRGIVEQCCASVCSLYQLENYCN"
)

# Shaped like a UniProt answer, with a shortened sequence.
INSULIN = {
    "entryType": "UniProtKB reviewed (Swiss-Prot)",
    "primaryAccession": "P01308",
    "uniProtkbId": "INS_HUMAN",
    "organism": {"scientificName": "Homo sapiens", "commonName": "Human", "taxonId": 9606},
    "proteinDescription": {"recommendedName": {"fullName": {"value": "Insulin"}}},
    "sequence": {"value": "MALWMRLLPL", "length": 10},
    "features": [
        {
            "type": "Peptide",
            "location": {"start": {"value": 8}, "end": {"value": 10}},
            "description": "Insulin A chain",
        },
        {
            "type": "Chain",
            "location": {"start": {"value": 2}, "end": {"value": 6}},
            "description": "Insulin B chain",
        },
        {
            "type": "Peptide",
            "location": {"start": {"value": 3}, "end": {"value": 5}},
            "description": "A smaller piece of B",
        },
        {
            "type": "Chain",
            "location": {"start": {"value": 1}, "end": {"modifier": "UNKNOWN"}},
            "description": "Unknown end",
        },
    ],
}


@pytest.fixture(scope="session")
def alembic_config():
    return Config(Path(__file__).parent.parent / "alembic.ini")


@pytest.fixture(scope="session")
def engine(alembic_config):
    """A fresh ribora_test database, built by the real migrations."""
    url = make_url(get_settings().database_url)
    admin = create_engine(url, isolation_level="AUTOCOMMIT")
    with admin.connect() as connection:
        connection.execute(text(f"DROP DATABASE IF EXISTS {TEST_DB} WITH (FORCE)"))
        connection.execute(text(f"CREATE DATABASE {TEST_DB}"))
    engine = create_engine(url.set(database=TEST_DB))
    with engine.connect() as connection:
        alembic_config.attributes["connection"] = connection
        command.upgrade(alembic_config, "head")
    yield engine
    engine.dispose()
    with admin.connect() as connection:
        connection.execute(text(f"DROP DATABASE {TEST_DB} WITH (FORCE)"))
    admin.dispose()


@pytest.fixture
def session(engine):
    """A session whose changes are undone after the test."""
    with engine.connect() as connection:
        transaction = connection.begin()
        with Session(connection, join_transaction_mode="create_savepoint") as session:
            yield session
        transaction.rollback()


class FakeUniprot:
    def __init__(self):
        # Entries by ID. Every other ID gives human insulin.
        self.answers = {}
        # Entries by a part of the search.
        self.found = {}
        # Set this to give every request the same answer.
        self.answer = None
        self.requests = []

    def __call__(self, request):
        self.requests.append(request)
        if isinstance(self.answer, Exception):
            raise self.answer
        if self.answer:
            return self.answer
        if request.url.path.endswith("/accessions"):
            wanted = request.url.params["accessions"].split(",")
            entries = [self.answers[one] for one in wanted if one in self.answers]
            return httpx2.Response(200, json={"results": entries})
        if request.url.path.endswith("/search"):
            query = request.url.params["query"]
            entries = [entry for part, entry in self.found.items() if part in query]
            return httpx2.Response(200, json={"results": entries})
        accession = request.url.path.split("/")[-1].removesuffix(".json")
        return httpx2.Response(200, json=self.answers.get(accession, INSULIN))


def entry(accession, name="Insulin", species="Human", residues="MALWMRLLPL"):
    """Shaped like a UniProt answer."""
    return INSULIN | {
        "primaryAccession": accession,
        "organism": {"scientificName": species, "commonName": species},
        "proteinDescription": {"recommendedName": {"fullName": {"value": name}}},
        "sequence": {"value": residues},
        "features": [],
    }


LIBRARY = {
    "P01308 Insulin OS=Homo sapiens OX=9606 GN=INS PE=1 SV=1": HUMAN,
    "P01317 Insulin OS=Bos taurus OX=9913 GN=INS PE=1 SV=2": COW,
    "P99999 Cytochrome c OS=Homo sapiens OX=9606 GN=CYCS PE=1 SV=2": "MGDVEKGKKIFIMKCSQCHTVEKGGKHKTGPNLHGLFGRKTGQAPGYSYTAANKNKGIIW",
}


@pytest.fixture(scope="session")
def small_library(tmp_path_factory):
    """A real BLAST database with three proteins."""
    folder = tmp_path_factory.mktemp("blast")
    proteins = "".join(
        f">sp|{title.replace(' ', '|X ', 1)}\n{residues}\n" for title, residues in LIBRARY.items()
    )
    command = ["makeblastdb", "-dbtype", "prot", "-parse_seqids", "-title", "Small", "-in", "-"]
    command += ["-out", str(folder / blast.DATABASE_NAME)]
    subprocess.run(command, input=proteins, text=True, check=True, capture_output=True)
    (folder / blast.RELEASE_FILE).write_text("2026_04")
    return folder


@pytest.fixture
def library(small_library, monkeypatch):
    monkeypatch.setattr(get_settings(), "blast_library", str(small_library))


@pytest.fixture
def uniprot():
    return FakeUniprot()


@pytest.fixture(autouse=True)
def quick_passwords(monkeypatch):
    """Real password checks are slow on purpose. Tests do not need that."""
    monkeypatch.setattr(
        accounts, "_hasher", PasswordHasher(time_cost=1, memory_cost=8, parallelism=1)
    )


@pytest.fixture
def api(session):
    """The website as Sana sees it, who is logged in."""
    app.dependency_overrides[get_session] = lambda: session
    client = TestClient(app)
    details = {"name": "Sana", "email": "sana@example.com", "password": "long enough"}
    client.post("/account", json=details)
    yield client
    app.dependency_overrides.clear()


@pytest.fixture
def work(session, uniprot):
    """Do everything in the queue, like a worker."""

    def work():
        with httpx2.Client(transport=httpx2.MockTransport(uniprot)) as client:
            for lane in ("ai", "tools"):
                while job := queue.claim(session, lane):
                    worker.run_job(session, client, job)

    return work


@pytest.fixture
def make_project(session):
    def make_project():
        user = User(email="student@example.com", name="Student")
        session.add(user)
        session.flush()
        project = Project(user_id=user.id, title="Insulin in mammals")
        session.add(project)
        session.flush()
        return project

    return make_project


def pasted(name, residues):
    return {"name": name, "residues": residues}


@pytest.fixture
def compare(api, work):
    """Start a comparison, let the worker finish it and return the address of the project."""

    def compare(*items, **options):
        response = api.post("/comparisons", json={"items": items, **options})
        assert response.status_code == 202, response.text
        work()
        return f"/projects/{response.json()['id']}"

    return compare
