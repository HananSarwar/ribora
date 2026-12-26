import { UNIPROT_ID } from "../fasta";
import { getJson } from "../getJson";
import {
  type AlphafoldModel,
  makeAlphafoldStructure,
  makePdbStructure,
  type PdbMolecule,
  type PdbSummary,
  type ProteinFacts,
  type Structure,
} from "./structure";
import { getFacts } from "../uniprot";

const PDBE = "https://www.ebi.ac.uk/pdbe/api";
const PDBE_NAME = "The Protein Data Bank";
const ALPHAFOLD = "https://alphafold.ebi.ac.uk/api/prediction";

// With less than this measured, the whole shape from AlphaFold shows more.
const ENOUGH_COVERAGE = 0.3;

const PDB_ID = /^[1-9][a-z0-9]{3}$/i;

/** PDBe puts every answer under the ID that was asked for. */
type ById<Answer> = Record<string, Answer>;

type BestStructure = { pdb_id: string; coverage: number };

type UniprotMappings = {
  UniProt: Record<string, { mappings: { entity_id: number }[] }>;
};

export const isStructureId = (text: string) => PDB_ID.test(text) || UNIPROT_ID.test(text);

/**
 * Find the structure for a UniProt or PDB ID. A measured structure comes first, and a
 * prediction if there is none, or only a small piece. The browser asks the databases
 * itself, so this costs our server nothing.
 */
export async function loadStructure(id: string, signal: AbortSignal): Promise<Structure> {
  if (PDB_ID.test(id)) return loadPdb(id.toLowerCase(), null, signal);
  if (!UNIPROT_ID.test(id)) {
    throw new Error("This is not a UniProt or PDB ID. IDs look like P69905 or 4HHB.");
  }
  const accession = id.toUpperCase();
  const best = await askPdbe<BestStructure[]>(`mappings/best_structures/${accession}`, accession, signal);
  const measured = best?.[0];
  if (measured && measured.coverage >= ENOUGH_COVERAGE) {
    return loadPdb(measured.pdb_id, { accession, coverage: measured.coverage }, signal);
  }
  const predicted = await loadAlphafold(accession, measured?.coverage ?? 0, signal);
  if (predicted) return predicted;
  if (measured) return loadPdb(measured.pdb_id, { accession, coverage: measured.coverage }, signal);
  throw new Error(
    `Nobody has measured or predicted the shape of ${accession} yet. Try another protein.`,
  );
}

async function loadPdb(
  pdbId: string,
  asked: { accession: string; coverage: number } | null,
  signal: AbortSignal,
): Promise<Structure> {
  const [summaries, molecules, mappings, experiments] = await Promise.all([
    askPdbe<PdbSummary[]>(`pdb/entry/summary/${pdbId}`, pdbId, signal),
    askPdbe<PdbMolecule[]>(`pdb/entry/molecules/${pdbId}`, pdbId, signal),
    askPdbe<UniprotMappings>(`mappings/uniprot/${pdbId}`, pdbId, signal),
    askPdbe<{ resolution?: number | null }[]>(`pdb/entry/experiment/${pdbId}`, pdbId, signal),
  ]);
  if (!summaries?.[0] || !molecules) {
    throw new Error(`The Protein Data Bank has no entry with the ID ${pdbId.toUpperCase()}.`);
  }
  const facts = await getMoleculeFacts(mappings, signal);
  const wanted = asked && {
    molecules: findMolecules(mappings, asked.accession),
    coverage: asked.coverage,
  };
  const resolution = experiments?.[0]?.resolution ?? null;
  return makePdbStructure(pdbId, summaries[0], resolution, molecules, facts, wanted);
}

function findMolecules(mappings: UniprotMappings | null, accession: string): number[] {
  return mappings?.UniProt[accession]?.mappings.map(({ entity_id }) => entity_id) ?? [];
}

async function getMoleculeFacts(
  mappings: UniprotMappings | null,
  signal: AbortSignal,
): Promise<Map<number, ProteinFacts>> {
  const accessions = Object.entries(mappings?.UniProt ?? {});
  const facts = await getFacts(accessions.map(([accession]) => accession), signal);
  return new Map(
    accessions.flatMap(([accession, { mappings: places }]) => {
      const fact = facts.get(accession);
      return fact ? places.map(({ entity_id }): [number, ProteinFacts] => [entity_id, fact]) : [];
    }),
  );
}

/** The prediction for a protein, or null if AlphaFold DB has none. */
async function loadAlphafold(
  accession: string,
  measured: number,
  signal: AbortSignal,
): Promise<Structure | null> {
  const [models, facts] = await Promise.all([
    getJson<AlphafoldModel[]>(`${ALPHAFOLD}/${accession}`, "AlphaFold DB", signal),
    getFacts([accession], signal),
  ]);
  const fact = facts.get(accession);
  if (!fact) throw new Error(`UniProt has no entry with the ID ${accession}.`);
  // Other forms of the protein can be in the answer too.
  const model = models?.find(({ uniprotAccession }) => uniprotAccession === accession);
  return model ? makeAlphafoldStructure(model, fact, measured) : null;
}

async function askPdbe<Answer>(
  path: string,
  id: string,
  signal: AbortSignal,
): Promise<Answer | null> {
  const answer = await getJson<ById<Answer>>(`${PDBE}/${path}`, PDBE_NAME, signal);
  return answer?.[id] ?? null;
}
