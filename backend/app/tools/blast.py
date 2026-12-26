"""BLAST searches our copy of Swiss-Prot, the part of UniProt that experts checked."""

import re
from functools import lru_cache
from pathlib import Path
from typing import Any

from app.config import get_settings
from app.tools import program
from app.tools.errors import InvalidInput, ToolUnavailable

DATABASE_NAME = "swissprot"
RELEASE_FILE = "release.txt"

MIN_LETTERS = 10
MAX_LETTERS = 1500
MAX_HITS = 50
# Below this length the usual settings find nothing. BLAST has special ones.
SHORT_PROTEIN = 30
# How many matches this good we expect by chance alone. Short sequences never score high.
MAX_EVALUE = 0.001
MAX_EVALUE_SHORT = 1

COLUMNS = ("saccver", "pident", "length", "qcovs", "evalue", "stitle")


def search(kind: str, residues: str) -> list[dict[str, Any]]:
    """The best matches first. DNA and RNA are translated before they are compared."""
    if len(residues) < MIN_LETTERS:
        raise InvalidInput(f"BLAST needs at least {MIN_LETTERS} letters.")
    if len(residues) > MAX_LETTERS:
        raise InvalidInput(f"This sequence is too long. BLAST takes {MAX_LETTERS} letters here.")
    if kind == "protein":
        is_short = len(residues) < SHORT_PROTEIN
        method = ["blastp", "-task", "blastp-short" if is_short else "blastp"]
        evalue = MAX_EVALUE_SHORT if is_short else MAX_EVALUE
    else:
        method = ["blastx"]
        evalue = MAX_EVALUE
        residues = residues.replace("U", "T")
    command = [
        *method,
        *("-db", str(_library() / DATABASE_NAME)),
        *("-evalue", str(evalue)),
        *("-max_target_seqs", str(MAX_HITS)),
        *("-outfmt", f"6 {' '.join(COLUMNS)}"),
    ]
    output = program.run("BLAST", command, program.to_fasta([residues])).stdout
    hits: dict[str, dict[str, Any]] = {}
    for line in output.splitlines():
        hit = _read_hit(line)
        # One protein can match in several places. The first is the best.
        hits.setdefault(hit["accession"], hit)
    return list(hits.values())


def _read_hit(line: str) -> dict[str, Any]:
    values = dict(zip(COLUMNS, line.split("\t"), strict=True))
    # A title looks like "Insulin OS=Homo sapiens OX=9606 GN=INS PE=1 SV=1".
    name, _, rest = values["stitle"].partition(" OS=")
    return {
        "accession": values["saccver"],
        "name": name,
        "species": re.split(r" [A-Z]{2}=", rest)[0],
        "identity": float(values["pident"]),
        "coverage": int(values["qcovs"]),
        "evalue": float(values["evalue"]),
    }


def _library() -> Path:
    library = Path(get_settings().blast_library)
    if not (library / RELEASE_FILE).exists():
        raise ToolUnavailable(
            "The protein library is not ready yet. After the first start this takes about ten"
            " minutes. Please try again later."
        )
    return library


def release() -> str:
    """The UniProt release our copy was made from, such as "2026_04"."""
    return (_library() / RELEASE_FILE).read_text().strip()


@lru_cache
def version() -> str:
    # The first line is "blastp: 2.16.0+".
    output = program.run("BLAST", ["blastp", "-version"]).stdout
    return output.split("\n")[0].removeprefix("blastp: ").removesuffix("+")
