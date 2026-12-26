import uuid
from typing import Annotated

from fastapi import APIRouter, Response
from pydantic import AfterValidator, BaseModel, ConfigDict, StringConstraints

from app import accounts
from app.api.deps import LOGIN_COOKIE, LoginToken, OptionalUser, SessionDep
from app.api.fields import text_of
from app.config import get_settings
from app.models import User

router = APIRouter(tags=["account"])

Email = Annotated[
    str,
    StringConstraints(
        strip_whitespace=True, max_length=254, pattern=r"^[^@\s\x00]+@[^@\s\x00]+\.[^@\s\x00]+$"
    ),
    AfterValidator(str.lower),
]


class SignUpIn(BaseModel):
    name: Annotated[str, text_of(100)]
    email: Email
    password: Annotated[str, StringConstraints(min_length=8, max_length=128)]
    roll_no: Annotated[str, text_of(50)] | None = None


class LogInIn(BaseModel):
    email: Email
    password: Annotated[str, StringConstraints(max_length=128)]


class AccountOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    name: str
    email: str
    roll_no: str | None


@router.get("/account", response_model=AccountOut | None)
def get_account(user: OptionalUser) -> User | None:
    """Who is logged in, or null."""
    return user


@router.post("/account", status_code=201, response_model=AccountOut)
def sign_up(body: SignUpIn, session: SessionDep, response: Response) -> User:
    user = accounts.sign_up(session, body.name, body.email, body.password, body.roll_no)
    _set_cookie(response, accounts.start_login(session, user))
    return user


@router.post("/login", response_model=AccountOut)
def log_in(body: LogInIn, session: SessionDep, response: Response) -> User:
    user = accounts.log_in(session, body.email, body.password)
    _set_cookie(response, accounts.start_login(session, user))
    return user


@router.post("/logout", status_code=204)
def log_out(token: LoginToken, session: SessionDep, response: Response) -> None:
    if token:
        accounts.end_login(session, token)
    response.delete_cookie(LOGIN_COOKIE)


def _set_cookie(response: Response, token: str) -> None:
    response.set_cookie(
        LOGIN_COOKIE,
        token,
        max_age=int(accounts.LOGIN_LASTS.total_seconds()),
        # Scripts cannot read it, and other websites cannot use it.
        httponly=True,
        samesite="lax",
        secure=get_settings().https_only,
    )
