import asyncio
from collections.abc import AsyncIterator

from sqlalchemy import create_engine
from sqlalchemy.orm import Session
from starlette.concurrency import run_in_threadpool

from app.config import get_settings

# Per process. PostgreSQL allows 100 connections by default, for all processes together.
MAX_CONNECTIONS = 10

# Made once, while the program starts. The first connection opens when it is needed.
engine = create_engine(
    get_settings().database_url,
    # Replaces connections the database closed while they were idle.
    pool_pre_ping=True,
    pool_size=MAX_CONNECTIONS,
    max_overflow=0,
    connect_args={"connect_timeout": 10},
)

# In a rush, requests wait here instead of each blocking a thread. Blocked threads could
# otherwise keep the requests that do have a connection from ever finishing.
_turns = asyncio.Semaphore(MAX_CONNECTIONS)


async def get_session() -> AsyncIterator[Session]:
    async with _turns:
        # Answers are built after the commit. That should not ask the database again.
        session = Session(engine, expire_on_commit=False)
        try:
            yield session
        finally:
            await run_in_threadpool(session.close)
