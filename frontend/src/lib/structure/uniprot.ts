import { getJson } from "./getJson";
import type { ProteinFacts } from "./structure";

const URL = "https://rest.uniprot.org/uniprotkb";
const DATABASE = "UniProt";
const MOST_ENTRIES = 100;
const MOST_FOUND = 8;

// Everyday names for species that UniProt calls something else. The server has the same list.
const EVERYDAY_NAMES: Record<string, string> = { Bovine: "Cow" };

type Name = { fullName: { value: string } };

type Entry = {
  primaryAccession: string;
  uniProtkbId: string;
  organism?: { scientificName: string; commonName?: string };
  proteinDescription?: { recommendedName?: Name; submissionNames?: Name[] };
  comments?: { commentType: string; texts?: { value: string }[] }[];
};

export type FoundProtein = { accession: string } & ProteinFacts;

/** What UniProt knows about these entries. Entries that it removed are missing. */
export async function getFacts(
  accessions: string[],
  signal: AbortSignal,
): Promise<Map<string, ProteinFacts>> {
  if (accessions.length === 0) return new Map();
  const wanted = accessions.slice(0, MOST_ENTRIES);
  const found = await ask("accessions", { accessions: wanted.join(","), size: String(wanted.length) }, signal);
  return new Map(found.map((facts) => [facts.accession, facts]));
}

/** Checked proteins that fit a name, such as "human insulin". */
export function findProteins(name: string, signal: AbortSignal): Promise<FoundProtein[]> {
  // Only words, so that nothing in the text steers the search. UniProt uses American spelling.
  const words = name.replace(/[^\p{L}\p{N}-]+/gu, " ").trim().toLowerCase().replaceAll("haem", "hem");
  const query = words ? `(${words}) AND reviewed:true` : "";
  if (!query) return Promise.resolve([]);
  return ask("search", { query, size: String(MOST_FOUND) }, signal);
}

async function ask(
  path: string,
  params: Record<string, string>,
  signal: AbortSignal,
): Promise<FoundProtein[]> {
  const fields = "accession,id,protein_name,organism_name,cc_function";
  const url = `${URL}/${path}?${new URLSearchParams({ ...params, fields })}`;
  const answer = await getJson<{ results: Entry[] }>(url, DATABASE, signal);
  return (answer?.results ?? []).flatMap((entry) => readEntry(entry) ?? []);
}

function readEntry(entry: Entry): FoundProtein | null {
  // Removed entries have no species.
  if (!entry.organism) return null;
  const { recommendedName, submissionNames } = entry.proteinDescription ?? {};
  const species = entry.organism.commonName ?? entry.organism.scientificName;
  const job = entry.comments?.find(({ commentType }) => commentType === "FUNCTION");
  return {
    accession: entry.primaryAccession,
    name: (recommendedName ?? submissionNames?.[0])?.fullName.value ?? entry.uniProtkbId,
    species: EVERYDAY_NAMES[species] ?? species,
    job: job?.texts?.[0] ? firstSentence(job.texts[0].value) : null,
  };
}

/** The first sentence, without references such as " (PubMed:123, PubMed:456)". */
export function firstSentence(text: string): string {
  const clean = text.replace(/ \((?:PubMed:\d+(?:, )?)+\)/g, "");
  return clean.split(/(?<=[^.]{12}\.)\s+(?=[A-Z])/)[0]!;
}
