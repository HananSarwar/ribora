from pydantic import StringConstraints


def text_of(max_length: int) -> StringConstraints:
    # PostgreSQL cannot store the character with code 0.
    return StringConstraints(
        strip_whitespace=True, min_length=1, max_length=max_length, pattern=r"^[^\x00]*$"
    )
