"""Runs the workflows in the queue: python -m app.worker

Start as many of these as the server has room for. Each one runs one workflow at a time.
"""

import logging
import signal
import threading
import time
from collections.abc import Iterator
from contextlib import contextmanager

import httpx2
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from app import cache, queue, steps
from app.db import engine
from app.tools.errors import ToolError

logger = logging.getLogger(__name__)

LOOK_EVERY_SECONDS = 0.5
WAIT_AFTER_DATABASE_ERROR_SECONDS = 5
CLEAN_CACHE_EVERY_SECONDS = 3600


def run_job(session: Session, client: httpx2.Client, job: queue.Job) -> None:
    """Run the steps of a workflow until it is done, fails or is stopped."""
    try:
        while step := queue.start_next_step(session, job):
            if job.attempts > queue.MAX_ATTEMPTS:
                queue.fail_step(session, job, step, "This stopped several times. Please try again.")
                return
            try:
                result, tool_version = steps.run(session, client, job.project_id, step)
            except ToolError as error:
                session.rollback()
                queue.fail_step(session, job, step, str(error))
                return
            except SQLAlchemyError:
                # Not the fault of this workflow: it goes on once its claim runs out.
                raise
            except Exception:
                logger.exception("Step %s failed", step.run_id)
                session.rollback()
                queue.fail_step(session, job, step, "Something went wrong. Please try again.")
                return
            queue.finish_step(session, job, step, result, tool_version)
    except queue.ClaimLost:
        logger.info("Workflow %s was stopped or taken over", job.workflow_id)


@contextmanager
def keep_claim(job: queue.Job) -> Iterator[None]:
    """Renew the claim in the background for as long as the job runs."""
    finished = threading.Event()

    def renew() -> None:
        while not finished.wait(queue.CLAIM_LASTS.total_seconds() / 3):
            try:
                with Session(engine) as session:
                    queue.renew(session, job)
            except SQLAlchemyError:
                logger.exception("Could not renew the claim on workflow %s", job.workflow_id)

    thread = threading.Thread(target=renew, daemon=True)
    thread.start()
    try:
        yield
    finally:
        finished.set()
        thread.join()


def run_next(client: httpx2.Client) -> bool:
    """Run one workflow. Returns whether there was one."""
    with Session(engine) as session:
        job = queue.claim(session)
        if job is None:
            return False
        with keep_claim(job):
            run_job(session, client, job)
    return True


def main() -> None:
    logging.basicConfig(level=logging.INFO, format="%(levelname)s: %(message)s")
    logging.getLogger("httpx2").setLevel(logging.WARNING)
    stopping = threading.Event()
    for signal_number in (signal.SIGTERM, signal.SIGINT):
        signal.signal(signal_number, lambda *_: stopping.set())

    logger.info("Worker started")
    next_cleaning = time.monotonic()
    with httpx2.Client(timeout=20, follow_redirects=True) as client:
        while not stopping.is_set():
            try:
                if time.monotonic() >= next_cleaning:
                    with Session(engine) as session:
                        cache.remove_expired(session)
                    next_cleaning = time.monotonic() + CLEAN_CACHE_EVERY_SECONDS
                if not run_next(client):
                    stopping.wait(LOOK_EVERY_SECONDS)
            except SQLAlchemyError:
                logger.exception("Database problem, trying again soon")
                stopping.wait(WAIT_AFTER_DATABASE_ERROR_SECONDS)
    logger.info("Worker stopped")


if __name__ == "__main__":
    main()
