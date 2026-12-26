"""What Clustal Omega and MAFFT have in common."""

from app.tools import program
from app.tools.errors import InvalidInput, ToolError

MIN_SEQUENCES = 2
MAX_SEQUENCES = 20
# Memory grows quickly with length, and free servers have about 512 MB.
MAX_LETTERS = 1500


def align(label: str, command: list[str], sequences: list[str]) -> list[str]:
    """Line sequences up. Returns them in the same order, with "-" for gaps."""
    check_count(len(sequences))
    if max(map(len, sequences)) > MAX_LETTERS:
        raise InvalidInput(
            f"These proteins are too long. Each one can have at most {MAX_LETTERS} letters."
        )

    output = program.run(label, command, program.to_fasta(sequences)).stdout
    # Each record is ">number", then the letters over one or more lines.
    aligned = ["".join(record.split("\n")[1:]) for record in output.split(">")[1:]]
    # Never show an alignment whose letters are not the ones we sent.
    if [row.replace("-", "") for row in aligned] != sequences or len(set(map(len, aligned))) != 1:
        raise ToolError(f"{label} sent an answer we could not read.")
    return aligned


def check_count(count: int) -> None:
    if count < MIN_SEQUENCES:
        raise InvalidInput("Choose at least two sequences to compare.")
    if count > MAX_SEQUENCES:
        raise InvalidInput(f"Choose at most {MAX_SEQUENCES} sequences.")
