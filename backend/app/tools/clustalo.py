import subprocess
from functools import lru_cache

from app.tools.errors import InvalidInput, ToolError, ToolUnavailable

MAX_SEQUENCES = 20
# Memory grows quickly with length, and free servers have about 512 MB.
MAX_LETTERS = 1500
TIMEOUT_SECONDS = 60
SEQTYPES = {"protein": "Protein", "dna": "DNA", "rna": "RNA"}


def align(kind: str, sequences: list[str]) -> list[str]:
    """Line sequences up. Returns them in the same order, with "-" for gaps."""
    if len(sequences) < 2:
        raise InvalidInput("Choose at least two sequences to compare.")
    if len(sequences) > MAX_SEQUENCES:
        raise InvalidInput(f"Choose at most {MAX_SEQUENCES} sequences.")
    if max(map(len, sequences)) > MAX_LETTERS:
        raise InvalidInput(f"Each sequence can have at most {MAX_LETTERS} letters.")

    fasta = "".join(f">{number}\n{letters}\n" for number, letters in enumerate(sequences))
    output = _run(
        "--infile=-",
        f"--seqtype={SEQTYPES[kind]}",
        "--outfmt=fasta",
        "--output-order=input-order",
        "--threads=1",
        fasta=fasta,
    )
    # Each record is ">number", then the letters over one or more lines.
    aligned = ["".join(record.split("\n")[1:]) for record in output.split(">")[1:]]
    # Never show an alignment whose letters are not the ones we sent.
    if [row.replace("-", "") for row in aligned] != sequences or len(set(map(len, aligned))) != 1:
        raise ToolError("Clustal Omega sent an answer we could not read.")
    return aligned


@lru_cache
def version() -> str:
    return _run("--version").strip()


def _run(*arguments: str, fasta: str = "") -> str:
    try:
        return subprocess.run(
            ["clustalo", *arguments],
            input=fasta,
            capture_output=True,
            text=True,
            timeout=TIMEOUT_SECONDS,
            check=True,
        ).stdout
    except FileNotFoundError as error:
        raise ToolUnavailable("Clustal Omega is not installed on the server.") from error
    except subprocess.TimeoutExpired as error:
        raise ToolUnavailable("This took too long. Try fewer or shorter sequences.") from error
    except subprocess.CalledProcessError as error:
        raise ToolError("Clustal Omega could not line these up.") from error
