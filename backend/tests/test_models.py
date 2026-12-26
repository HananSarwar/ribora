import pytest
from alembic import command
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError

from app.models import (
    Base,
    Explanation,
    Project,
    Report,
    Sequence,
    StepRun,
    Tool,
    User,
    Workflow,
    WorkflowStep,
)


def add(session, row):
    session.add(row)
    session.flush()
    return row


@pytest.fixture
def project(session):
    user = add(session, User(email="student@example.com", name="Student"))
    return add(session, Project(user_id=user.id, title="Insulin in mammals"))


@pytest.fixture
def workflow(session, project):
    return add(session, Workflow(project_id=project.id, origin="user"))


@pytest.fixture
def step(session, workflow):
    return add(
        session, WorkflowStep(workflow_id=workflow.id, step_no=1, tool_id="uniprot", done_by="ai")
    )


def test_migrations_match_the_models(engine, alembic_config):
    with engine.connect() as connection:
        alembic_config.attributes["connection"] = connection
        command.check(alembic_config)


def test_tools_are_ready(session):
    assert set(session.scalars(select(Tool.id))) == {
        "uniprot",
        "blast",
        "clustalo",
        "fasttree",
        "mafft",
        "planner",
    }


def test_ai_and_user_runs_are_both_kept(session, step):
    add(session, StepRun(step_id=step.id, tool_id="uniprot", run_by="ai", is_selected=True))
    add(session, StepRun(step_id=step.id, tool_id="uniprot", run_by="user"))
    assert session.scalar(select(func.count()).select_from(StepRun)) == 2


def test_only_one_run_per_step_is_selected(session, step):
    add(session, StepRun(step_id=step.id, tool_id="uniprot", run_by="ai", is_selected=True))
    with pytest.raises(IntegrityError, match="uq_step_runs_selected"):
        add(session, StepRun(step_id=step.id, tool_id="uniprot", run_by="user", is_selected=True))


def test_a_step_cannot_use_a_result_from_another_workflow(session, project, step):
    other = add(session, Workflow(project_id=project.id, origin="user"))
    with pytest.raises(IntegrityError, match="input_step_id"):
        add(
            session,
            WorkflowStep(
                workflow_id=other.id,
                step_no=1,
                tool_id="clustalo",
                done_by="ai",
                input_step_id=step.id,
            ),
        )


def test_a_plan_cannot_use_an_unknown_tool(session, workflow):
    with pytest.raises(IntegrityError, match="tool_id"):
        add(
            session,
            WorkflowStep(workflow_id=workflow.id, step_no=1, tool_id="made-up", done_by="ai"),
        )


def test_the_same_uniprot_entry_is_stored_once_per_project(session, project):
    def insulin():
        return Sequence(
            project_id=project.id,
            name="Insulin",
            kind="protein",
            residues="MALW",
            source="uniprot",
            accession="P01308",
        )

    add(session, insulin())
    with pytest.raises(IntegrityError, match="uq_sequences"):
        add(session, insulin())


def test_email_ignores_capital_letters(session, project):
    with pytest.raises(IntegrityError, match="uq_users_email_lower"):
        add(session, User(email="Student@Example.com", name="Someone"))


def test_deleting_a_user_deletes_everything_they_own(session, project, workflow, step):
    add(
        session,
        WorkflowStep(
            workflow_id=workflow.id,
            step_no=2,
            tool_id="clustalo",
            done_by="ai",
            input_step_id=step.id,
        ),
    )
    run = add(session, StepRun(step_id=step.id, tool_id="uniprot", run_by="ai"))
    add(session, Explanation(run_id=run.id, lang="ur", body="Yeh insulin hai."))
    add(session, Report(project_id=project.id, title="Report"))
    session.delete(session.get(User, project.user_id))
    session.flush()
    for table in Base.metadata.sorted_tables:
        if table.name not in ("tools", "api_cache"):
            assert session.scalar(select(func.count()).select_from(table)) == 0, table.name
