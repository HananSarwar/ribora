from typing import Annotated

from pydantic import BaseModel, ConfigDict, StringConstraints


def text_of(max_length: int) -> StringConstraints:
    # PostgreSQL cannot store the character with code 0.
    return StringConstraints(
        strip_whitespace=True, min_length=1, max_length=max_length, pattern=r"^[^\x00]*$"
    )


class UniprotItem(BaseModel):
    model_config = ConfigDict(extra="forbid")

    accession: str


class PastedItem(BaseModel):
    model_config = ConfigDict(extra="forbid")

    name: Annotated[str, text_of(100)]
    residues: str


Item = UniprotItem | PastedItem


def to_item(item: Item) -> str | tuple[str, str]:
    """A UniProt ID, or a pasted (name, letters)."""
    return item.accession if isinstance(item, UniprotItem) else (item.name, item.residues)
