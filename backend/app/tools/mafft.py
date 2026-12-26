import re
from functools import lru_cache

from app.tools import aligner, program

SEQTYPES = {"protein": "--amino", "dna": "--nuc", "rna": "--nuc"}


def align(kind: str, sequences: list[str]) -> list[str]:
    # FFT-NS-i with two rounds of refinement. MAFFT's slower methods need about
    # a minute for 20 long sequences that have little in common.
    method = ["--retree", "2", "--maxiterate", "2"]
    command = ["mafft", *method, SEQTYPES[kind], "--preservecase", "--thread", "1", "--quiet", "-"]
    return aligner.align("MAFFT", command, sequences)


@lru_cache
def version() -> str:
    # MAFFT prints "v7.505 (2022/Apr/10)", on stderr.
    result = program.run("MAFFT", ["mafft", "--version"])
    found = re.search(r"v([\d.]+)", result.stdout + result.stderr)
    return found[1] if found else "unknown"
