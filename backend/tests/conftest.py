import uuid
from pathlib import Path

import httpx2
import pytest
from alembic import command
from alembic.config import Config
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, make_url, text
from sqlalchemy.orm import Session

from app.api.deps import get_http_client
from app.config import get_settings
from app.db import get_session
from app.main import app
from app.models import Sequence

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
        self.answer = httpx2.Response(200, json=INSULIN)
        self.requests = []

    def __call__(self, request):
        self.requests.append(request)
        if isinstance(self.answer, Exception):
            raise self.answer
        return self.answer


@pytest.fixture
def uniprot():
    return FakeUniprot()


@pytest.fixture
def api(session, uniprot):
    app.dependency_overrides[get_session] = lambda: session
    app.dependency_overrides[get_http_client] = lambda: httpx2.Client(
        transport=httpx2.MockTransport(uniprot)
    )
    yield TestClient(app)
    app.dependency_overrides.clear()


@pytest.fixture
def url(api):
    project = api.post("/projects", json={"title": "Insulin in mammals"}).json()
    return f"/projects/{project['id']}/sequences"


@pytest.fixture
def project_url(url):
    return url.removesuffix("/sequences")


@pytest.fixture
def add(session, project_url):
    def add(species, residues, kind="protein"):
        row = Sequence(
            project_id=uuid.UUID(project_url.split("/")[-1]),
            name="Insulin",
            species=species,
            kind=kind,
            residues=residues,
            source="user",
        )
        session.add(row)
        session.flush()
        return str(row.id)

    return add
