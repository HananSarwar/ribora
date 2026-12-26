import { inSentence } from "../alignment";

export type PartKind = "protein" | "nucleic" | "ligand";

/** One kind of molecule in a structure. There can be several copies of it. */
export type Part = {
  id: string;
  name: string;
  kind: PartKind;
  /** What each copy is called in the file. */
  chains: string[];
  /** Amino acids or DNA letters of a chain, or atoms of a small molecule. */
  size: number;
  /** What it does, from UniProt. */
  job: string | null;
};

/** "bcif" is a smaller form of "cif". */
export type AtomFile = { url: string; format: "bcif" | "cif" };

export type Structure = {
  title: string;
  species: string | null;
  parts: Part[];
  /** Where the browser gets the positions of the atoms. */
  file: AtomFile;
  /** Measured in a laboratory, or predicted by AlphaFold. */
  isPredicted: boolean;
  /** How much of the wanted protein was measured, from 0 to 1. */
  coverage: number;
  source: { name: string; url: string; details: string };
};

/** What UniProt knows about a protein. */
export type ProteinFacts = { name: string; species: string; job: string | null };

/** The protein that someone asked for by its UniProt ID. */
export type WantedProtein = {
  /** The numbers of its molecules in the file. */
  molecules: number[];
  /** How much of it was measured, from 0 to 1. */
  coverage: number;
};

export type PdbSummary = { title: string; experimental_method: string[] };

export type PdbMolecule = {
  entity_id: number;
  molecule_type: string;
  molecule_name: string[];
  length?: number;
  in_struct_asyms: string[];
  chem_comp_ids?: string[];
  bound_details?: { formula: string | null; synonyms: { value: string }[] }[];
  source?: { organism_scientific_name: string | null }[];
};

export type AlphafoldModel = {
  uniprotAccession: string;
  cifUrl: string;
  sequenceStart: number;
  sequenceEnd: number;
  globalMetricValue: number;
};

// What laboratories add to keep a protein stable or to make crystals.
const LABORATORY_HELPERS = new Set(
  "SO4 PO4 GOL EDO PEG PGE PG4 1PE DMS ACT ACY FMT CIT TRS EPE MES MPD IPA EOH BME CL NA K IOD BR NH4 NO3 UNX".split(" "),
);

/** The structure in an entry of the Protein Data Bank. `facts` are by the number of the molecule. */
export function makePdbStructure(
  pdbId: string,
  summary: PdbSummary,
  resolution: number | null,
  molecules: PdbMolecule[],
  facts: Map<number, ProteinFacts>,
  wanted: WantedProtein | null,
): Structure {
  const isWanted = ({ id }: Part) => wanted?.molecules.includes(Number(id)) ?? false;
  const parts = molecules
    .flatMap((molecule) => makePart(molecule, facts) ?? [])
    // It can be one of many proteins that were measured together.
    .toSorted((a, b) => Number(isWanted(b)) - Number(isWanted(a)));
  const chains = parts.filter(({ kind }) => kind !== "ligand");
  const known = [...facts.values()];
  const species = [...new Set(known.map((one) => one.species))];
  const id = pdbId.toUpperCase();
  const method = summary.experimental_method.join(", ");
  return {
    title:
      parts.find(isWanted)?.name ??
      writeTitle((chains.length > 0 ? chains : parts).map(({ name }) => name), id),
    species: species.length > 0 ? species.join(", ") : null,
    parts,
    file: {
      url: `https://www.ebi.ac.uk/pdbe/entry-files/download/${pdbId}.bcif`,
      format: "bcif",
    },
    isPredicted: false,
    coverage: wanted?.coverage ?? 1,
    source: {
      name: `Protein Data Bank ${id}`,
      url: `https://www.ebi.ac.uk/pdbe/entry/pdb/${pdbId}`,
      details: [method, resolution && `${resolution} Å`, summary.title].filter(Boolean).join(", "),
    },
  };
}

function makePart(molecule: PdbMolecule, facts: Map<number, ProteinFacts>): Part | null {
  const { entity_id, molecule_type, molecule_name, chem_comp_ids = [] } = molecule;
  const shared = {
    id: String(entity_id),
    chains: molecule.in_struct_asyms,
    name: molecule_name[0] ?? "Unknown",
    job: null,
  };
  if (molecule_type.startsWith("polypeptide")) {
    const fact = facts.get(entity_id);
    return {
      ...shared,
      kind: "protein",
      name: fact?.name ?? shared.name,
      size: molecule.length ?? 0,
      job: fact?.job ?? null,
    };
  }
  if (molecule_type.includes("nucleotide")) {
    return {
      ...shared,
      kind: "nucleic",
      name: nameStrand(shared.name),
      size: molecule.length ?? 0,
    };
  }
  if (molecule_type === "bound" && !chem_comp_ids.some((id) => LABORATORY_HELPERS.has(id))) {
    const details = molecule.bound_details?.[0];
    return {
      ...shared,
      kind: "ligand",
      name: nameLigand(shared.name, details?.synonyms.map(({ value }) => value) ?? []),
      size: countAtoms(details?.formula ?? ""),
    };
  }
  return null;
}

/** "DNA" instead of a name that spells every letter, such as "DNA (5'-D(*CP*GP*C)-3')". */
function nameStrand(name: string): string {
  return /^([DR]NA) *\(\d'-/.exec(name)?.[1] ?? name;
}

/** The shortest name that is a word: "HEME" instead of "PROTOPORPHYRIN IX CONTAINING FE". */
function nameLigand(name: string, synonyms: string[]): string {
  const words = synonyms.filter((one) => /^[a-z]{4,}$/i.test(one));
  const best = [name, ...words].toSorted((a, b) => a.length - b.length)[0]!;
  return best.charAt(0).toUpperCase() + best.slice(1).toLowerCase();
}

/** The atoms in "C34 H32 Fe N4 O4", without hydrogen, which these files leave out. */
export function countAtoms(formula: string): number {
  return [...formula.matchAll(/\b([A-Z][a-z]?)(\d*)\b/g)]
    .filter(([, element]) => element !== "H")
    .reduce((total, [, , count]) => total + Number(count || 1), 0);
}

function writeTitle(names: string[], pdbId: string): string {
  const [first, second, ...others] = [...new Set(names)];
  if (!first) return pdbId;
  if (!second) return first;
  return others.length > 0
    ? `${first} and ${others.length + 1} more`
    : `${first} and ${inSentence(second)}`;
}

export function makeAlphafoldStructure(model: AlphafoldModel, facts: ProteinFacts, measured: number): Structure {
  const accession = model.uniprotAccession;
  return {
    title: facts.name,
    species: facts.species,
    parts: [
      {
        id: "1",
        name: facts.name,
        kind: "protein",
        chains: ["A"],
        size: model.sequenceEnd - model.sequenceStart + 1,
        job: facts.job,
      },
    ],
    // 3Dmol.js cannot read the smaller files of AlphaFold DB.
    file: { url: model.cifUrl, format: "cif" },
    isPredicted: true,
    coverage: measured,
    source: {
      name: `AlphaFold DB ${accession}`,
      url: `https://alphafold.ebi.ac.uk/entry/${accession}`,
      details: `a prediction, average confidence ${Math.round(model.globalMetricValue)} of 100`,
    },
  };
}
