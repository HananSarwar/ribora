from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse

from app.api import alignments, health, projects
from app.tools.errors import ToolError

app = FastAPI(title="Ribora API")
app.include_router(health.router)
app.include_router(projects.router)
app.include_router(alignments.router)


@app.exception_handler(ToolError)
def show_tool_error(request: Request, error: ToolError) -> JSONResponse:
    return JSONResponse(status_code=error.status_code, content={"detail": str(error)})
