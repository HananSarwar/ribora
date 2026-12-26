"""Answers of tools, kept so that the same work is not done twice."""

import hashlib
import json
from collections.abc import Callable
from datetime import timedelta
from typing import Any

from sqlalchemy import delete, func, select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.orm import Session

from app.models import ApiCache


def remember(
    session: Session,
    key: str,
    tool_id: str,
    keep_for: timedelta,
    compute: Callable[[], dict[str, Any]],
) -> dict[str, Any]:
    """The saved answer for this key, or a new one from `compute`, which is then saved."""
    saved = session.scalar(
        select(ApiCache.response).where(ApiCache.key == key, ApiCache.expires_at > func.now())
    )
    # Tools can take a minute. Do not keep a database connection busy meanwhile.
    session.commit()
    if saved is not None:
        return saved

    response = compute()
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
    session.commit()
    return response


def fingerprint(*parts: Any) -> str:
    """A short key for inputs that are too long to be a key themselves."""
    return hashlib.sha256(json.dumps(parts).encode()).hexdigest()


def remove_expired(session: Session) -> None:
    session.execute(delete(ApiCache).where(ApiCache.expires_at <= func.now()))
    session.commit()
