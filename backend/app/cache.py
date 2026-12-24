from datetime import timedelta
from typing import Any

from sqlalchemy import func, select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.orm import Session

from app.models import ApiCache


def get(session: Session, key: str) -> dict[str, Any] | None:
    return session.scalar(
        select(ApiCache.response).where(ApiCache.key == key, ApiCache.expires_at > func.now())
    )


def put(
    session: Session, key: str, tool_id: str, response: dict[str, Any], keep_for: timedelta
) -> None:
    values = {
        "tool_id": tool_id,
        "response": response,
        "created_at": func.now(),
        "expires_at": func.now() + keep_for,
    }
    session.execute(
        insert(ApiCache)
        .values(key=key, **values)
        .on_conflict_do_update(index_elements=[ApiCache.key], set_=values)
    )
