import pytest
from fastapi.testclient import TestClient

from app.site import create_site

PASSWORD = "correct-horsé-battery"


@pytest.fixture
def site(api, tmp_path):
    (tmp_path / "assets").mkdir()
    (tmp_path / "assets" / "app.js").write_text("run()")
    (tmp_path / "index.html").write_text("<title>Ribora</title>")
    return TestClient(create_site(PASSWORD, tmp_path))


@pytest.mark.parametrize("path", ["/", "/api/projects", "/api/docs", "/assets/app.js", "/health/"])
@pytest.mark.parametrize("auth", [None, ("me", "wrong"), (PASSWORD, "")])
def test_nothing_opens_without_the_password(site, path, auth):
    response = site.get(path, auth=auth, follow_redirects=False)
    assert response.status_code == 401
    assert response.headers["www-authenticate"].startswith("Basic")


@pytest.mark.parametrize("header", ["Basic", "Basic !!!", "Bearer x", "Basic bm9jb2xvbg=="])
def test_broken_headers_are_refused(site, header):
    assert site.get("/", headers={"Authorization": header}).status_code == 401


def test_the_site_with_the_password(site):
    site.auth = (b"anyone", PASSWORD.encode())
    assert site.get("/api/account").json() is None
    details = {"name": "Ali", "email": "ali@example.com", "password": "long enough"}
    assert site.post("/api/account", json=details).status_code == 201
    assert site.get("/api/projects").json() == []
    assert site.get("/api/nothing").status_code == 404
    assert site.get("/assets/app.js").text == "run()"
    assert site.get("/assets/gone.js").status_code == 404
    for path in ("/", "/tools/compare", "/projects/1"):
        assert "Ribora" in site.get(path).text


def test_health_needs_no_password(site):
    assert site.get("/health").json() == {"status": "ok"}


@pytest.mark.parametrize("password", ["", "short"])
def test_the_site_does_not_start_without_a_good_password(password, tmp_path):
    with pytest.raises(RuntimeError, match="SITE_PASSWORD"):
        create_site(password, tmp_path)
