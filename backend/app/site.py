"""The whole site in one server: the web app, and the API under /api.

Used online. During development Vite serves the web app instead.
"""

import base64
import binascii
import hmac
from pathlib import Path

from fastapi import FastAPI
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from starlette.datastructures import Headers
from starlette.middleware.gzip import GZipMiddleware
from starlette.responses import PlainTextResponse
from starlette.types import ASGIApp, Receive, Scope, Send

from app.config import get_settings
from app.main import app as api

WEBSITE = Path(__file__).parent.parent / "website"
MIN_PASSWORD = 12


class PasswordGate:
    """Ask for one shared password before anything else, while the site is being tested.

    The browser shows its own password window. Any user name is accepted.
    """

    def __init__(self, app: ASGIApp, password: str):
        self.app = app
        self.password = password.encode()

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        # Render checks /health without a password. It only says "ok".
        if scope["type"] != "http" or scope["path"] == "/health" or self._knows(scope):
            await self.app(scope, receive, send)
            return
        response = PlainTextResponse(
            "Ribora is private for now. Reload the page to enter the password.",
            status_code=401,
            headers={"WWW-Authenticate": 'Basic realm="Ribora", charset="UTF-8"'},
        )
        await response(scope, receive, send)

    def _knows(self, scope: Scope) -> bool:
        scheme, _, value = Headers(scope=scope).get("authorization", "").partition(" ")
        if scheme.lower() != "basic":
            return False
        try:
            _, _, password = base64.b64decode(value, validate=True).partition(b":")
        except (binascii.Error, ValueError):
            return False
        return hmac.compare_digest(password, self.password)


def create_site(password: str, website: Path = WEBSITE) -> FastAPI:
    if len(password) < MIN_PASSWORD:
        raise RuntimeError(f"Set SITE_PASSWORD to at least {MIN_PASSWORD} characters.")
    site = FastAPI(docs_url=None, redoc_url=None, openapi_url=None)
    site.add_middleware(GZipMiddleware)
    site.add_middleware(PasswordGate, password=password)
    site.mount("/api", api)
    site.mount("/assets", StaticFiles(directory=website / "assets"))

    @site.get("/health")
    def health() -> dict[str, str]:
        return {"status": "ok"}

    @site.get("/{path:path}")
    def page(path: str) -> FileResponse:
        """Every other address is a screen of the web app, which reads the address itself."""
        return FileResponse(website / "index.html", headers={"Cache-Control": "no-cache"})

    return site


def start() -> FastAPI:
    """For the server: uvicorn --factory app.site:start"""
    return create_site(get_settings().site_password)
