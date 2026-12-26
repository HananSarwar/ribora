"""Accounts and logins.

A login is a random token in a cookie. The database keeps only its fingerprint, so
nobody can log in with what a stolen copy of the database holds.
"""

import hashlib
import secrets
from datetime import timedelta

from argon2 import PasswordHasher
from argon2.exceptions import VerifyMismatchError
from sqlalchemy import delete, func, select, update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.models import Login, User

LOGIN_LASTS = timedelta(days=30)
# After this many wrong passwords in a row, an account takes a short break.
MAX_WRONG_PASSWORDS = 10
BREAK_LASTS = timedelta(minutes=5)

# Settings that OWASP recommends. Each check takes 19 MB of memory for a moment.
_hasher = PasswordHasher(time_cost=2, memory_cost=19 * 1024, parallelism=1)
# Checked when there is no such account, so that the answer takes equally long.
_NO_ACCOUNT_HASH = _hasher.hash(secrets.token_hex())


class AccountError(Exception):
    """The message is shown to the user."""

    status_code = 422


class EmailTaken(AccountError):
    status_code = 409


class WrongLogin(AccountError):
    status_code = 401


class TooManyAttempts(AccountError):
    status_code = 429


def sign_up(session: Session, name: str, email: str, password: str, roll_no: str | None) -> User:
    user = User(name=name, email=email, roll_no=roll_no, password_hash=_hasher.hash(password))
    session.add(user)
    try:
        session.commit()
    except IntegrityError as error:
        session.rollback()
        raise EmailTaken("There is already an account with this email. Log in instead.") from error
    return user


def log_in(session: Session, email: str, password: str) -> User:
    user = session.scalar(select(User).where(func.lower(User.email) == email))
    if user is None or user.password_hash is None:
        _matches(_NO_ACCOUNT_HASH, password)
        raise WrongLogin("The email or the password is wrong.")
    _check_break(session, user)
    if not _matches(user.password_hash, password):
        # Counted by the database, so that guesses at the same moment all count.
        session.execute(
            update(User)
            .where(User.id == user.id)
            .values(wrong_passwords=User.wrong_passwords + 1, last_wrong_at=func.now())
        )
        session.commit()
        raise WrongLogin("The email or the password is wrong.")
    user.wrong_passwords = 0
    session.commit()
    return user


def _check_break(session: Session, user: User) -> None:
    if user.wrong_passwords < MAX_WRONG_PASSWORDS:
        return
    if session.scalar(select(func.now() - user.last_wrong_at < BREAK_LASTS)):
        raise TooManyAttempts("Too many wrong passwords. Please wait five minutes.")
    user.wrong_passwords = 0


def _matches(password_hash: str, password: str) -> bool:
    try:
        return _hasher.verify(password_hash, password)
    except VerifyMismatchError:
        return False


def set_password(session: Session, email: str, password: str) -> bool:
    """Set a new password and log the user out everywhere. False if there is no such account."""
    user = session.scalar(select(User).where(func.lower(User.email) == email.lower()))
    if user is None:
        return False
    user.password_hash = _hasher.hash(password)
    user.wrong_passwords = 0
    session.execute(delete(Login).where(Login.user_id == user.id))
    session.commit()
    return True


def start_login(session: Session, user: User) -> str:
    """Returns the token for the cookie."""
    token = secrets.token_urlsafe(32)
    session.add(
        Login(
            token_hash=_fingerprint(token),
            user_id=user.id,
            expires_at=func.now() + LOGIN_LASTS,
        )
    )
    session.commit()
    return token


def find_user(session: Session, token: str) -> User | None:
    return session.scalar(
        select(User)
        .join(Login, Login.user_id == User.id)
        .where(Login.token_hash == _fingerprint(token), Login.expires_at > func.now())
    )


def end_login(session: Session, token: str) -> None:
    session.execute(delete(Login).where(Login.token_hash == _fingerprint(token)))
    session.commit()


def remove_expired(session: Session) -> None:
    session.execute(delete(Login).where(Login.expires_at <= func.now()))
    session.commit()


def _fingerprint(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()
