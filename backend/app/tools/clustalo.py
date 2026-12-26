from functools import lru_cache

from app.tools import aligner, program

SEQTYPES = {"protein": "Protein", "dna": "DNA", "rna": "RNA"}


def align(kind: str, sequences: list[str]) -> list[str]:
    command = [
        "clustalo",
        "--infile=-",
        f"--seqtype={SEQTYPES[kind]}",
        "--outfmt=fasta",
        "--output-order=input-order",
        "--threads=1",
    ]
    return aligner.align("Clustal Omega", command, sequences)


@lru_cache
def version() -> str:
    return program.run("Clustal Omega", ["clustalo", "--version"]).stdout.strip()
