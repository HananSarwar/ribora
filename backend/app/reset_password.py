"""Gives someone who forgot their password a new one: python -m app.reset_password EMAIL"""

import secrets
import sys

from sqlalchemy.orm import Session

from app import accounts
from app.db import engine


def main() -> None:
    if len(sys.argv) != 2:
        raise SystemExit("Write the email of the account: python -m app.reset_password EMAIL")
    password = secrets.token_urlsafe(9)
    with Session(engine) as session:
        if not accounts.set_password(session, sys.argv[1], password):
            raise SystemExit("There is no account with this email.")
    print(f"The new password is {password}")


if __name__ == "__main__":
    main()
