from functools import lru_cache

from app.tools import program
from app.tools.errors import InvalidInput, ToolError

MAX_SEQUENCES = 20
# Memory grows quickly with length, and free servers have about 512 MB.
MAX_LETTERS = 1500
SEQTYPES = {"protein": "Protein", "dna": "DNA", "rna": "RNA"}


def align(kind: str, sequences: list[str]) -> list[str]:
    """Line sequences up. Returns them in the same order, with "-" for gaps."""
    if len(sequences) < 2:
        raise InvalidInput("Choose at least two sequences to compare.")
    if len(sequences) > MAX_SEQUENCES:
        raise InvalidInput(f"Choose at most {MAX_SEQUENCES} sequences.")
    if max(map(len, sequences)) > MAX_LETTERS:
        raise InvalidInput(f"Each sequence can have at most {MAX_LETTERS} letters.")

    command = [
        "clustalo",
        "--infile=-",
        f"--seqtype={SEQTYPES[kind]}",
        "--outfmt=fasta",
        "--output-order=input-order",
        "--threads=1",
    ]
    output = program.run("Clustal Omega", command, program.to_fasta(sequences)).stdout
    # Each record is ">number", then the letters over one or more lines.
    aligned = ["".join(record.split("\n")[1:]) for record in output.split(">")[1:]]
    # Never show an alignment whose letters are not the ones we sent.
    if [row.replace("-", "") for row in aligned] != sequences or len(set(map(len, aligned))) != 1:
        raise ToolError("Clustal Omega sent an answer we could not read.")
    return aligned


@lru_cache
def version() -> str:
    return program.run("Clustal Omega", ["clustalo", "--version"]).stdout.strip()
