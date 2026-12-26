import logging

from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse
from sqlalchemy.exc import OperationalError
from sqlalchemy.exc import TimeoutError as NoFreeConnection

from app.accounts import AccountError
from app.api import accounts, comparisons, health, history, plans, projects, reports, runs, searches
from app.tools.errors import ToolError

logger = logging.getLogger(__name__)

app = FastAPI(title="Ribora API")
app.include_router(health.router)
app.include_router(accounts.router)
app.include_router(projects.router)
app.include_router(history.router)
app.include_router(runs.router)
app.include_router(comparisons.router)
app.include_router(plans.router)
app.include_router(searches.router)
app.include_router(reports.router)


@app.exception_handler(ToolError)
@app.exception_handler(AccountError)
def show_error(request: Request, error: ToolError | AccountError) -> JSONResponse:
    return JSONResponse(status_code=error.status_code, content={"detail": str(error)})


@app.exception_handler(OperationalError)
@app.exception_handler(NoFreeConnection)
def show_database_error(request: Request, error: Exception) -> JSONResponse:
    logger.error("Database problem at %s", request.url.path, exc_info=error)
    return JSONResponse(
        status_code=503,
        content={"detail": "Ribora is busy right now. Please try again in a minute."},
    )
