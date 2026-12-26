import sys

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import func, select, text
from sqlalchemy.orm import Session

from app import accounts, reset_password
from app.config import get_settings
from app.main import app
from app.models import Login, User

ALI = {"name": "Ali", "email": "ali@example.com", "password": "correct horse", "roll_no": "BI-07"}


@pytest.fixture
def guest(api):
    """Someone who is not logged in. `api` is Sana, who is."""
    return TestClient(app)


def log_in(client, password=ALI["password"], email=ALI["email"]):
    return client.post("/login", json={"email": email, "password": password})


def test_sign_up_log_out_and_log_in(guest):
    assert guest.get("/account").json() is None
    response = guest.post("/account", json=ALI)
    assert response.status_code == 201
    account = response.json()
    assert account == {
        "id": account["id"],
        "name": "Ali",
        "email": "ali@example.com",
        "roll_no": "BI-07",
    }
    assert guest.get("/account").json() == account

    old_cookie = dict(guest.cookies)
    assert guest.post("/logout").status_code == 204
    assert guest.get("/account").json() is None
    # The token itself is worthless now, not only gone from this browser.
    assert TestClient(app, cookies=old_cookie).get("/account").json() is None

    assert log_in(guest, email=" ALI@Example.com ").json() == account
    assert guest.get("/account").json() == account


def test_the_cookie(guest, monkeypatch):
    cookie = guest.post("/account", json=ALI).headers["set-cookie"]
    assert "HttpOnly" in cookie
    assert "SameSite=lax" in cookie
    assert "Secure" not in cookie
    monkeypatch.setattr(get_settings(), "https_only", True)
    assert "Secure" in log_in(guest).headers["set-cookie"]


def test_nothing_secret_is_stored(guest, session):
    guest.post("/account", json=ALI)
    user = session.scalars(select(User).where(User.email == ALI["email"])).one()
    assert user.password_hash.startswith("$argon2id$")
    assert ALI["password"] not in user.password_hash
    token = guest.cookies["ribora_login"]
    assert token not in session.scalars(select(Login.token_hash)).all()


@pytest.mark.parametrize(
    "changes",
    [
        {"email": "ali"},
        {"email": "ali@example"},
        {"email": "a li@example.com"},
        {"password": "short"},
        {"password": "x" * 129},
        {"name": "  "},
    ],
)
def test_wrong_details(guest, changes):
    assert guest.post("/account", json=ALI | changes).status_code == 422


def test_an_email_is_used_once(guest):
    guest.post("/account", json=ALI)
    response = guest.post("/account", json=ALI | {"email": "Ali@Example.com"})
    assert (response.status_code, "already an account" in response.text) == (409, True)


def test_a_wrong_password_and_an_unknown_email_look_the_same(guest):
    guest.post("/account", json=ALI)
    wrong = log_in(guest, "wrong password")
    unknown = log_in(guest, email="nobody@example.com")
    assert (wrong.status_code, wrong.json()) == (401, unknown.json())


def test_guessing_is_slowed_down(guest, session):
    guest.post("/account", json=ALI)
    for _ in range(accounts.MAX_WRONG_PASSWORDS):
        assert log_in(guest, "wrong password").status_code == 401
    # Now even the right one has to wait.
    assert log_in(guest).status_code == 429
    session.execute(text("UPDATE users SET last_wrong_at = now() - interval '6 minutes'"))
    session.expire_all()
    assert log_in(guest, "wrong password").status_code == 401
    assert log_in(guest).status_code == 200


def test_logins_run_out(guest, session):
    guest.post("/account", json=ALI)
    session.execute(text("UPDATE logins SET expires_at = now() - interval '1 second'"))
    assert guest.get("/account").json() is None
    accounts.remove_expired(session)
    assert session.scalar(select(func.count()).select_from(Login)) == 0


def test_guests_can_do_nothing_else(guest):
    project = "/projects/00000000-0000-0000-0000-000000000000"
    requests = [("GET", "/projects"), ("GET", "/history"), ("DELETE", project), ("PATCH", project)]
    requests += [("POST", path) for path in ("/questions", "/comparisons", "/searches")]
    requests += [("GET", f"{project}/{what}") for what in ("progress", "results", "items", "plan")]
    requests += [("GET", f"{project}/report"), ("PUT", f"{project}/report")]
    requests += [("POST", f"{project}/{what}") for what in ("stop", "retry", "approve")]
    for method, path in requests:
        response = guest.request(method, path, json={})
        assert response.status_code == 401, path
    # Every address of the API is in one of these lists.
    public = {"/health", "/health/db", "/account", "/login", "/logout"}
    checked = {path.replace(project, "/projects/{project_id}") for _, path in requests}
    assert set(app.openapi()["paths"]) == public | checked


def test_a_forgotten_password(guest, engine, session, monkeypatch, capsys):
    guest.post("/account", json=ALI)
    connection = session.connection()
    monkeypatch.setattr(
        reset_password,
        "Session",
        lambda engine: Session(connection, join_transaction_mode="create_savepoint"),
    )
    monkeypatch.setattr(sys, "argv", ["reset_password", "ALI@example.com"])
    reset_password.main()
    session.expire_all()
    password = capsys.readouterr().out.split()[-1]
    assert guest.get("/account").json() is None
    assert log_in(guest).status_code == 401
    assert log_in(guest, password).status_code == 200

    monkeypatch.setattr(sys, "argv", ["reset_password", "nobody@example.com"])
    with pytest.raises(SystemExit, match="no account"):
        reset_password.main()


def test_a_token_we_never_gave(api):
    stranger = TestClient(app, cookies={"ribora_login": "made up"})
    assert stranger.get("/account").json() is None
