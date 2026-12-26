"""What a user changed in the report of a project.

The website writes the draft from the results. Only changes are kept here, so the
rest of the report always fits the results.
"""

import uuid
from typing import Any

from sqlalchemy import func, select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.orm import Session

from app.models import Report


def find_changes(session: Session, project_id: uuid.UUID) -> dict[str, Any]:
    return session.scalar(select(Report.changes).where(Report.project_id == project_id)) or {}


def save_changes(session: Session, project_id: uuid.UUID, changes: dict[str, Any]) -> None:
    session.execute(
        insert(Report)
        .values(project_id=project_id, changes=changes)
        .on_conflict_do_update(
            index_elements=[Report.project_id],
            set_={"changes": changes, "updated_at": func.now()},
        )
    )
    session.commit()
