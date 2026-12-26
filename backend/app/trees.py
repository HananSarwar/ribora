"""Drawing a family tree from an alignment."""

from datetime import timedelta

from sqlalchemy.orm import Session

from app import cache
from app.tools import fasttree

KEEP_TREES_FOR = timedelta(days=30)


def draw(session: Session, kind: str, aligned: list[str]) -> dict[str, str]:
    """Leaf 0 in the tree is the first aligned row, leaf 1 the second, and so on."""
    return cache.remember(
        session,
        f"fasttree:{fasttree.version()}:{cache.fingerprint(kind, aligned)}",
        "fasttree",
        KEEP_TREES_FOR,
        lambda: {"newick": fasttree.draw(kind, aligned)},
    )
