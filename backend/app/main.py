from fastapi import FastAPI

from app.api import health

app = FastAPI(title="Ribora API")
app.include_router(health.router)
