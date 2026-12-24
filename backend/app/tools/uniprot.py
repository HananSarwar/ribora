import re
from dataclasses import dataclass
from typing import Any

import httpx2

from app.tools.errors import InvalidInput, NotFound, ToolError, ToolUnavailable

URL = "https://rest.uniprot.org/uniprotkb/{accession}.json"
FIELDS = "accession,id,protein_name,organism_name,sequence"

# Format published at https://www.uniprot.org/help/accession_numbers
ACCESSION = re.compile(
    r"[OPQ][0-9][A-Z0-9]{3}[0-9]|[A-NR-Z][0-9]([A-Z][A-Z0-9]{2}[0-9]){1,2}", re.ASCII
)


@dataclass(frozen=True)
class UniprotEntry:
    accession: str
    name: str
    species: str
    residues: str


def clean_accession(value: str) -> str:
    accession = value.strip().upper()
    if not ACCESSION.fullmatch(accession):
        raise InvalidInput("This is not a UniProt ID. An ID looks like P01308.")
    return accession


def fetch(client: httpx2.Client, accession: str) -> dict[str, Any]:
    """Get one entry from UniProt, as UniProt sends it."""
    try:
        response = client.get(URL.format(accession=accession), params={"fields": FIELDS})
    except httpx2.RequestError as error:
        raise ToolUnavailable("UniProt did not answer. Please try again.") from error
    if response.status_code == 404:
        raise NotFound(f"UniProt has no entry with the ID {accession}.")
    if response.status_code == 429 or response.status_code >= 500:
        raise ToolUnavailable("UniProt is busy right now. Please try again in a minute.")
    if response.status_code != 200:
        raise ToolError(f"UniProt refused the request (code {response.status_code}).")
    try:
        return response.json()
    except ValueError as error:
        raise ToolError("UniProt sent an answer we could not read.") from error


def parse(data: dict[str, Any]) -> UniprotEntry:
    if data.get("entryType") == "Inactive":
        raise NotFound("UniProt has removed this entry. Please choose another one.")
    try:
        organism = data["organism"]
        return UniprotEntry(
            accession=data["primaryAccession"],
            name=_protein_name(data),
            species=organism.get("commonName") or organism["scientificName"],
            residues=data["sequence"]["value"],
        )
    except (KeyError, IndexError) as error:
        raise ToolError("UniProt sent an answer we could not read.") from error


def _protein_name(data: dict[str, Any]) -> str:
    description = data.get("proteinDescription", {})
    # Reviewed entries have a recommended name, unreviewed ones a submitted name.
    if "recommendedName" in description:
        return description["recommendedName"]["fullName"]["value"]
    if description.get("submissionNames"):
        return description["submissionNames"][0]["fullName"]["value"]
    return data["uniProtkbId"]
