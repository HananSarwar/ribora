import re
from functools import lru_cache

from app.tools import program
from app.tools.errors import InvalidInput, ToolError

# Evolution models: LG for proteins, GTR for DNA and RNA.
MODELS = {"protein": ["-lg"], "dna": ["-nt", "-gtr"], "rna": ["-nt", "-gtr"]}


def draw(kind: str, aligned: list[str]) -> str:
    """Build a tree from aligned sequences.

    Returns Newick text in which 0, 1, 2... are the positions in `aligned`. The
    tree has no root: it shows who is close to whom, not who came first.
    """
    if len(aligned) < 3:
        raise InvalidInput("A family tree needs at least three sequences.")
    command = ["fasttree", *MODELS[kind], "-quiet"]
    tree = program.run("FastTree", command, program.to_fasta(aligned)).stdout.strip()
    # A leaf name follows "(" or ",". Every sequence must appear exactly once.
    leaves = sorted(int(leaf) for leaf in re.findall(r"[(,](\d+):", tree))
    if leaves != list(range(len(aligned))) or not tree.endswith(";"):
        raise ToolError("FastTree sent an answer we could not read.")
    return tree


@lru_cache
def version() -> str:
    # The help text starts with "FastTree 2.1.11 Double precision".
    result = program.run("FastTree", ["fasttree", "-help"])
    found = re.search(r"FastTree (?:version )?([\d.]+)", result.stdout + result.stderr)
    return found[1] if found else "unknown"
