"""Runs the workflows in the queue: python -m app.worker

Start as many of these as the server has room for. Each one runs the biology tools for one
workflow at a time, and meanwhile waits for up to AI_AT_ONCE answers of the AI.
"""

import logging
import signal
import threading
from collections.abc import Iterator
from contextlib import contextmanager

import httpx2
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from app import accounts, cache, queue, steps
from app.db import engine
from app.tools.errors import ToolError

logger = logging.getLogger(__name__)

AI_AT_ONCE = 8
# Eight threads look for questions, so together they still look four times per second.
LOOK_EVERY_SECONDS: dict[queue.Lane, float] = {"tools": 0.5, "ai": 2}
WAIT_AFTER_DATABASE_ERROR_SECONDS = 5
CLEAN_UP_EVERY_SECONDS = 3600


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
                session.rollback()
                # Saving also fails when the user has deleted the project.
                queue.check_claim(session, job)
                # Otherwise it is a database problem. The work goes on once its claim runs out.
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


def run_next(client: httpx2.Client, lane: queue.Lane) -> bool:
    """Run one workflow. Returns whether there was one."""
    with Session(engine) as session:
        job = queue.claim(session, lane)
        if job is None:
            return False
        with keep_claim(job):
            run_job(session, client, job)
    return True


def work(client: httpx2.Client, lane: queue.Lane, stopping: threading.Event) -> None:
    """Run one workflow after another, until the worker stops."""
    while not stopping.is_set():
        try:
            if not run_next(client, lane):
                stopping.wait(LOOK_EVERY_SECONDS[lane])
        except SQLAlchemyError:
            logger.exception("Database problem, trying again soon")
            stopping.wait(WAIT_AFTER_DATABASE_ERROR_SECONDS)


def clean_up(stopping: threading.Event) -> None:
    """Remove old answers and logins from time to time."""
    while not stopping.is_set():
        try:
            with Session(engine) as session:
                cache.remove_expired(session)
                accounts.remove_expired(session)
        except SQLAlchemyError:
            logger.exception("Could not remove what has expired")
        stopping.wait(CLEAN_UP_EVERY_SECONDS)


def main() -> None:
    logging.basicConfig(level=logging.INFO, format="%(levelname)s: %(message)s")
    logging.getLogger("httpx2").setLevel(logging.WARNING)
    stopping = threading.Event()
    for signal_number in (signal.SIGTERM, signal.SIGINT):
        signal.signal(signal_number, lambda *_: stopping.set())

    with httpx2.Client(timeout=20, follow_redirects=True) as client:
        lanes: list[queue.Lane] = ["tools"] + ["ai"] * AI_AT_ONCE
        threads = [threading.Thread(target=work, args=(client, lane, stopping)) for lane in lanes]
        threads.append(threading.Thread(target=clean_up, args=(stopping,)))
        for thread in threads:
            thread.start()
        logger.info("Worker started")
        for thread in threads:
            thread.join()
    logger.info("Worker stopped")


if __name__ == "__main__":
    main()
