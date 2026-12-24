import logging
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from app.db import get_session

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/health", tags=["health"])


@router.get("")
def health() -> dict[str, str]:
    """The server is running. Does not touch the database."""
    return {"status": "ok"}


@router.get("/db")
def health_db(session: Annotated[Session, Depends(get_session)]) -> dict[str, str]:
    """The server can reach the database."""
    try:
        session.execute(text("SELECT 1"))
    except SQLAlchemyError as error:
        logger.exception("Database check failed")
        raise HTTPException(status_code=503, detail="Database is not reachable") from error
    return {"status": "ok"}
