import { UNIPROT_ID } from "./fasta";
import { getJson } from "./getJson";
import type { ProteinFacts } from "./structure/structure";

const URL = "https://rest.uniprot.org/uniprotkb";
const DATABASE = "UniProt";
const MOST_ENTRIES = 100;

const SHORT_FIELDS = "accession,id,protein_name,gene_names,organism_name,length,cc_function";
const ALL_FIELDS = `${SHORT_FIELDS},sequence,cc_subcellular_location,cc_tissue_specificity,cc_disease,ft_signal,ft_propep,ft_chain,ft_peptide,ft_domain,xref_proteomes`;

// Everyday names for species that UniProt calls something else. The server has the same list.
const EVERYDAY_NAMES: Record<string, string> = { Bovine: "Cow" };

// UniProt uses American spelling.
const AMERICAN_SPELLING: [british: string, american: string][] = [
  ["haem", "hem"],
  ["oestr", "estr"],
  ["tumour", "tumor"],
];

/** Species to choose from, with the number that UniProt gives each. */
export const SPECIES = [
  { id: "", name: "Any species" },
  { id: "9606", name: "Human" },
  { id: "10090", name: "Mouse" },
  { id: "10116", name: "Rat" },
  { id: "9913", name: "Cow" },
  { id: "9031", name: "Chicken" },
  { id: "7955", name: "Zebrafish" },
  { id: "7227", name: "Fruit fly" },
  { id: "3702", name: "Thale cress (a plant)" },
  { id: "559292", name: "Baker's yeast" },
  { id: "83333", name: "E. coli (a bacterium)" },
];

type Text = { value: string };
type Name = { fullName: Text };

type Comment = {
  commentType: string;
  texts?: Text[];
  note?: { texts: Text[] };
  disease?: { diseaseId: string; description: string };
  subcellularLocations?: { location: Text }[];
};

type Feature = {
  type: string;
  description?: string;
  location: { start: { value?: number }; end: { value?: number } };
};

type Entry = {
  primaryAccession: string;
  uniProtkbId: string;
  organism?: { scientificName: string; commonName?: string };
  proteinDescription?: { recommendedName?: Name; submissionNames?: Name[] };
  genes?: { geneName?: Text; synonyms?: Text[] }[];
  comments?: Comment[];
  features?: Feature[];
  sequence?: { value?: string; length: number };
  uniProtKBCrossReferences?: { properties?: { key: string; value: string }[] }[];
};

export type FoundProtein = ProteinFacts & {
  accession: string;
  /** The symbol of its gene, such as INS. */
  gene: string | null;
  letters: number;
};

/** A piece of a protein. Its letters are counted from 1. */
export type ProteinPart = { kind: string; name: string; start: number; end: number };

export type Protein = FoundProtein & {
  scientificName: string;
  otherGeneNames: string[];
  /** Such as "Chromosome 11". */
  chromosome: string | null;
  /** All that is known about what it does. `job` is the first sentence. */
  functionText: string | null;
  placesInCell: string[];
  /** Where in the body it is made, in one sentence. */
  tissues: string | null;
  diseases: { name: string; text: string }[];
  parts: ProteinPart[];
  sequence: string;
};

export type SearchAnswer = { found: FoundProtein[]; total: number };

/** What UniProt knows about these entries. Entries that it removed are missing. */
export async function getFacts(
  accessions: string[],
  signal: AbortSignal,
): Promise<Map<string, ProteinFacts>> {
  if (accessions.length === 0) return new Map();
  const wanted = accessions.slice(0, MOST_ENTRIES);
  const params = { accessions: wanted.join(","), size: String(wanted.length) };
  const { found } = await ask("accessions", params, signal);
  return new Map(found.map((facts) => [facts.accession, facts]));
}

/** Checked entries that fit the name of a gene or protein, such as "INS" or "human insulin". */
export async function findProteins(
  name: string,
  { most, species = "" }: { most: number; species?: string },
  signal: AbortSignal,
): Promise<SearchAnswer> {
  const words = cleanWords(name);
  if (!words) return { found: [], total: 0 };
  // A gene with exactly this name comes first.
  const query = [
    `(gene_exact:"${words}" OR (${words}))`,
    "reviewed:true",
    ...(species ? [`organism_id:${species}`] : []),
  ].join(" AND ");
  return ask("search", { query, size: String(most) }, signal);
}

/** Only words, so that nothing in the text steers the search. */
function cleanWords(name: string): string {
  const words = name.replace(/[^\p{L}\p{N}-]+/gu, " ").trim().toLowerCase();
  return AMERICAN_SPELLING.reduce((text, [british, american]) => text.replaceAll(british, american), words);
}

async function ask(
  path: string,
  params: Record<string, string>,
  signal: AbortSignal,
): Promise<SearchAnswer> {
  const url = `${URL}/${path}?${new URLSearchParams({ ...params, fields: SHORT_FIELDS })}`;
  let total = 0;
  const answer = await getJson<{ results: Entry[] }>(url, DATABASE, signal, (headers) => {
    total = Number(headers.get("X-Total-Results"));
  });
  const found = (answer?.results ?? []).flatMap((entry) => readEntry(entry) ?? []);
  return { found, total };
}

/** Everything the screen of one protein shows. */
export async function getProtein(accession: string, signal: AbortSignal): Promise<Protein> {
  if (!UNIPROT_ID.test(accession)) {
    throw new Error(`${accession} is not a UniProt ID. An ID looks like P01308.`);
  }
  const url = `${URL}/${accession}.json?${new URLSearchParams({ fields: ALL_FIELDS })}`;
  const entry = await getJson<Entry>(url, DATABASE, signal);
  const short = entry && readEntry(entry);
  if (!short) throw new Error(`UniProt has no entry with the ID ${accession}.`);
  const comments = (type: string) =>
    (entry.comments ?? []).filter(({ commentType }) => commentType === type);
  return {
    ...short,
    scientificName: entry.organism!.scientificName,
    otherGeneNames: entry.genes?.[0]?.synonyms?.map(({ value }) => value) ?? [],
    chromosome: findChromosome(entry),
    functionText: joinTexts(comments("FUNCTION")),
    placesInCell: [
      ...new Set(
        comments("SUBCELLULAR LOCATION").flatMap(
          ({ subcellularLocations = [] }) => subcellularLocations.map(({ location }) => withoutDetail(location.value)),
        ),
      ),
    ],
    tissues: shorten(comments("TISSUE SPECIFICITY")),
    diseases: comments("DISEASE").flatMap(({ disease }) =>
      disease ? [{ name: disease.diseaseId, text: disease.description }] : [],
    ),
    parts: readParts(entry),
    sequence: entry.sequence?.value ?? "",
  };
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
    job: job?.texts?.[0] ? firstSentence(endSentence(job.texts[0].value)) : null,
    gene: entry.genes?.[0]?.geneName?.value ?? null,
    letters: entry.sequence?.length ?? 0,
  };
}

function findChromosome({ uniProtKBCrossReferences = [] }: Entry): string | null {
  const components = uniProtKBCrossReferences
    .flatMap(({ properties = [] }) => properties)
    .filter(({ key, value }) => key === "Component" && /^(Chromosome|Mitochondrion|Plasmid)/.test(value));
  return components[0]?.value ?? null;
}

function readParts({ features = [] }: Entry): ProteinPart[] {
  return features.flatMap(({ type, description, location: { start, end } }) =>
    start.value && end.value
      ? [{ kind: type, name: description || type, start: start.value, end: end.value }]
      : [],
  );
}

function joinTexts(comments: Comment[]): string | null {
  const texts = comments.flatMap(({ texts: found = [] }) => found.map(({ value }) => value));
  return texts.length > 0 ? texts.map(endSentence).join(" ") : null;
}

function shorten(comments: Comment[]): string | null {
  const text = joinTexts(comments);
  return text && firstSentence(text);
}

function endSentence(text: string): string {
  const clean = withoutSources(text);
  return clean.endsWith(".") ? clean : `${clean}.`;
}

/** The first sentence, without references. */
export function firstSentence(text: string): string {
  return withoutSources(text).split(/(?<=[^.]{12}\.)\s+(?=[A-Z])/)[0]!;
}

/** "Nucleus" instead of "Nucleus, PML body". */
function withoutDetail(place: string): string {
  return place.split(",")[0]!;
}

/** Remove references such as " (PubMed:123, PubMed:456)". */
function withoutSources(text: string): string {
  return text.replace(/ \((?:PubMed:\d+(?:, )?)+\)/g, "");
}
