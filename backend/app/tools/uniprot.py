import re
from dataclasses import dataclass
from typing import Any

import httpx2

from app.tools.errors import InvalidInput, NotFound, ToolError, ToolUnavailable

URL = "https://rest.uniprot.org/uniprotkb/{accession}.json"
SEARCH_URL = "https://rest.uniprot.org/uniprotkb/search"
ENTRIES_URL = "https://rest.uniprot.org/uniprotkb/accessions"
FIELDS = "accession,id,protein_name,organism_name,sequence,ft_chain,ft_peptide"

# Format published at https://www.uniprot.org/help/accession_numbers
ACCESSION = re.compile(
    r"[OPQ][0-9][A-Z0-9]{3}[0-9]|[A-NR-Z][0-9]([A-Z][A-Z0-9]{2}[0-9]){1,2}", re.ASCII
)


# Everyday names for species that UniProt calls something else.
EVERYDAY_NAMES = {"Bovine": "Cow"}


@dataclass(frozen=True)
class UniprotEntry:
    accession: str
    name: str
    species: str
    residues: str
    # The pieces left in the finished protein: name, start and end, counting from 1.
    parts: list[dict[str, Any]]


def clean_accession(value: str) -> str:
    accession = value.strip().upper()
    if not ACCESSION.fullmatch(accession):
        raise InvalidInput("This is not a UniProt ID. An ID looks like P01308.")
    return accession


def fetch(client: httpx2.Client, accession: str) -> dict[str, Any]:
    """Get one entry from UniProt, as UniProt sends it."""
    missing = f"UniProt has no entry with the ID {accession}."
    return _get(client, URL.format(accession=accession), {"fields": FIELDS}, missing)


def _get(
    client: httpx2.Client,
    url: str,
    params: dict[str, str | int],
    missing: str = "UniProt did not find this.",
) -> dict[str, Any]:
    try:
        response = client.get(url, params=params)
    except httpx2.RequestError as error:
        raise ToolUnavailable("UniProt did not answer. Please try again.") from error
    if response.status_code == 404:
        raise NotFound(missing)
    if response.status_code == 429 or response.status_code >= 500:
        raise ToolUnavailable("UniProt is busy right now. Please try again in a minute.")
    if response.status_code != 200:
        raise ToolError(f"UniProt refused the request (code {response.status_code}).")
    try:
        return response.json()
    except ValueError as error:
        raise ToolError("UniProt sent an answer we could not read.") from error


def find(
    client: httpx2.Client, gene: str, protein: str, scientific_name: str
) -> dict[str, Any] | None:
    """The best entry for a gene or protein of a species: its ID and length, or None."""
    species = f"organism_name:{_quote(scientific_name)}"
    reviewed = "reviewed:true"
    by_gene = f"gene_exact:{_quote(gene)}"
    searches = [
        (f"{by_gene} AND {species} AND {reviewed}", False),
        # Some species use another symbol. A name can also match relatives, so check it.
        (f"protein_name:{_quote(protein)} AND {species} AND {reviewed}", True),
        (f"{by_gene} AND {species}", False),
    ]
    for query, check_name in searches:
        for data in _search(client, query):
            if check_name and _protein_name(data).lower() != protein.lower():
                continue
            entry = parse(data)
            return {"accession": entry.accession, "length": len(entry.residues)}
    return None


def fetch_facts(client: httpx2.Client, accessions: list[str]) -> dict[str, dict[str, Any]]:
    """The species and, if known, the function of many entries, by their ID."""
    params = {
        "accessions": ",".join(accessions),
        "fields": "accession,organism_name,cc_function",
        "size": len(accessions),
    }
    answer = _get(client, ENTRIES_URL, params)
    return {
        entry["primaryAccession"]: {"species": _species(entry), "function": _function(entry)}
        for entry in answer.get("results", [])
        if "organism" in entry
    }


def _function(entry: dict[str, Any]) -> str | None:
    for comment in entry.get("comments", []):
        if comment.get("commentType") == "FUNCTION" and comment.get("texts"):
            return comment["texts"][0]["value"]
    return None


def _species(entry: dict[str, Any]) -> str:
    organism = entry["organism"]
    name = organism.get("commonName") or organism["scientificName"]
    return EVERYDAY_NAMES.get(name, name)


def _quote(text: str) -> str:
    """Letters, digits and simple signs in quotes, so that nothing in it steers the search."""
    return f'"{re.sub(r"[^\w .,/()-]", " ", text).strip()}"'


def _search(client: httpx2.Client, query: str) -> list[dict[str, Any]]:
    answer = _get(client, SEARCH_URL, {"query": query, "fields": FIELDS, "size": 5})
    return answer.get("results", [])


def parse(data: dict[str, Any]) -> UniprotEntry:
    if data.get("entryType") == "Inactive":
        raise NotFound("UniProt has removed this entry. Please choose another one.")
    try:
        return UniprotEntry(
            accession=data["primaryAccession"],
            name=_protein_name(data),
            species=_species(data),
            residues=data["sequence"]["value"],
            parts=_finished_parts(data),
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


def _finished_parts(data: dict[str, Any]) -> list[dict[str, Any]]:
    """The chains and peptides that remain once the body has cut the protein."""
    found = []
    for feature in data.get("features", []):
        start = feature["location"]["start"].get("value")
        end = feature["location"]["end"].get("value")
        if feature["type"] in ("Chain", "Peptide") and start and end:
            found.append({"name": feature.get("description", ""), "start": start, "end": end})
    # Some entries also list smaller pieces of a chain. Keep the longest, never overlapping.
    kept: list[dict[str, Any]] = []
    for part in sorted(found, key=lambda part: part["start"] - part["end"]):
        if all(part["end"] < other["start"] or part["start"] > other["end"] for other in kept):
            kept.append(part)
    return sorted(kept, key=lambda part: part["start"])
