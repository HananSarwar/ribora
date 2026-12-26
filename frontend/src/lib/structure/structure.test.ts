import { afterEach, expect, test, vi } from "vitest";

import { isStructureId, loadStructure } from "./loadStructure";
import { countAtoms } from "./structure";
import { describe, writeSize } from "./texts";
import { findProteins, firstSentence } from "./uniprot";

const signal = new AbortController().signal;

const entry = (accession: string, name: string, species = "Human") => ({
  primaryAccession: accession,
  uniProtkbId: `${accession}_X`,
  organism: { scientificName: "x", commonName: species },
  proteinDescription: { recommendedName: { fullName: { value: name } } },
  comments: [{ commentType: "FUNCTION", texts: [{ value: "Carries oxygen to the tissues (PubMed:1). More." }] }],
});

const chain = (entity_id: number, name: string, in_struct_asyms: string[]) => ({
  entity_id,
  molecule_type: "polypeptide(L)",
  molecule_name: [name],
  length: 141,
  in_struct_asyms,
});

const bound = (entity_id: number, name: string, code: string, formula: string, synonyms: string[]) => ({
  entity_id,
  molecule_type: "bound",
  molecule_name: [name],
  in_struct_asyms: ["E", "G"],
  chem_comp_ids: [code],
  bound_details: [{ formula, synonyms: synonyms.map((value) => ({ value })) }],
});

const HAEMOGLOBIN = {
  "summary/4hhb": { "4hhb": [{ title: "DEOXY", experimental_method: ["X-ray diffraction"] }] },
  "experiment/4hhb": { "4hhb": [{ resolution: 1.74 }] },
  "molecules/4hhb": {
    "4hhb": [
      chain(1, "alpha", ["A", "C"]),
      chain(2, "beta", ["B", "D"]),
      bound(3, "PROTOPORPHYRIN IX CONTAINING FE", "HEM", "C34 H32 Fe N4 O4", ["HEME"]),
      bound(4, "PHOSPHATE ION", "PO4", "O4 P", []),
      { entity_id: 5, molecule_type: "water", molecule_name: ["water"], in_struct_asyms: ["F"] },
    ],
  },
  "mappings/uniprot/4hhb": {
    "4hhb": { UniProt: { P69905: { mappings: [{ entity_id: 1 }] }, P68871: { mappings: [{ entity_id: 2 }] } } },
  },
  "uniprotkb/accessions": {
    results: [entry("P69905", "Hemoglobin subunit alpha"), entry("P68871", "Hemoglobin subunit beta")],
  },
};

/** Answer each request with the first text in its address, and everything else with 404. */
function answerWith(answers: Record<string, unknown>) {
  const ask = vi.fn(async (url: string) => {
    const key = Object.keys(answers).find((part) => url.includes(part));
    return key ? Response.json(answers[key]) : new Response("{}", { status: 404 });
  });
  vi.stubGlobal("fetch", ask);
  return ask;
}

afterEach(() => vi.unstubAllGlobals());

test("a structure from the Protein Data Bank", async () => {
  answerWith(HAEMOGLOBIN);
  const structure = await loadStructure("4HHB", signal);
  expect(structure.title).toBe("Hemoglobin subunit alpha and hemoglobin subunit beta");
  expect(structure.source.details).toBe("X-ray diffraction, 1.74 Å, DEOXY");
  // Water and what only helps to make crystals are not parts of the protein.
  expect(structure.parts.map(({ name, chains }) => [name, chains])).toEqual([
    ["Hemoglobin subunit alpha", ["A", "C"]],
    ["Hemoglobin subunit beta", ["B", "D"]],
    ["Heme", ["E", "G"]],
  ]);
  expect(structure.parts.map(writeSize)).toEqual(["141 amino acids", "141 amino acids", "43 atoms"]);
  expect(structure.parts[0]!.job).toBe("Carries oxygen to the tissues.");
  expect(describe(structure, null).en).toBe("From: Human. You see 4 chains, measured in a laboratory.");
  expect(describe(structure, structure.parts[0]!).en).toBe("A protein chain. 2 copies with 141 amino acids each.");
});

test("DNA has a short name, and names of its own stay", async () => {
  const strand = (entity_id: number, name: string) => ({
    ...chain(entity_id, name, ["A"]),
    molecule_type: "polydeoxyribonucleotide",
  });
  answerWith({
    ...HAEMOGLOBIN,
    "molecules/4hhb": { "4hhb": [strand(1, "DNA (5'-D(*CP*GP*C)-3')"), strand(2, "Widom DNA")] },
  });
  const { parts, title } = await loadStructure("4HHB", signal);
  expect(parts.map(({ name, kind }) => [name, kind])).toEqual([["DNA", "nucleic"], ["Widom DNA", "nucleic"]]);
  expect(title).toBe("DNA and widom DNA");
});

test("a UniProt ID opens its best structure", async () => {
  answerWith({ "best_structures/P68871": { P68871: [{ pdb_id: "4hhb", coverage: 0.42 }] }, ...HAEMOGLOBIN });
  const structure = await loadStructure("p68871", signal);
  expect(structure.source.name).toBe("Protein Data Bank 4HHB");
  // The protein that was asked for comes first.
  expect(structure.title).toBe("Hemoglobin subunit beta");
  expect(structure.parts[0]!.name).toBe("Hemoglobin subunit beta");
  expect(describe(structure, null).en).toContain("Only 42% of the whole protein was measured.");
});

test("a protein that nobody measured is predicted", async () => {
  const model = { cifUrl: "https://x/model.cif", sequenceStart: 1, sequenceEnd: 110, globalMetricValue: 71.6 };
  answerWith({
    "prediction/P01326": [
      { ...model, uniprotAccession: "P01326-2" },
      { ...model, uniprotAccession: "P01326" },
    ],
    "uniprotkb/accessions": { results: [entry("P01326", "Insulin-2", "Mouse")] },
  });
  const structure = await loadStructure("P01326", signal);
  expect(structure).toMatchObject({ title: "Insulin-2", isPredicted: true, file: { url: model.cifUrl, format: "cif" } });
  expect(structure.parts[0]!.size).toBe(110);
  expect(structure.source.details).toContain("72 of 100");
});

test("a small measured piece shows only if there is no prediction", async () => {
  const answers = {
    "best_structures/P69905": { P69905: [{ pdb_id: "4hhb", coverage: 0.03 }] },
    ...HAEMOGLOBIN,
  };
  answerWith(answers);
  expect(await loadStructure("P69905", signal)).toMatchObject({ isPredicted: false, coverage: 0.03 });
  const model = { uniprotAccession: "P69905", cifUrl: "x", sequenceStart: 1, sequenceEnd: 142, globalMetricValue: 98 };
  answerWith({ "prediction/P69905": [model], ...answers });
  const structure = await loadStructure("P69905", signal);
  expect(structure.isPredicted).toBe(true);
  expect(describe(structure, null).en).toContain("Only a small piece of this shape was measured");
});

test("helpful messages when there is nothing to show", async () => {
  answerWith({});
  await expect(loadStructure("insulin", signal)).rejects.toThrow("not a UniProt or PDB ID");
  await expect(loadStructure("9ZZZ", signal)).rejects.toThrow("no entry with the ID 9ZZZ");
  await expect(loadStructure("P01326", signal)).rejects.toThrow("UniProt has no entry");
  answerWith({ "uniprotkb/accessions": { results: [entry("P01326", "Insulin-2")] } });
  await expect(loadStructure("P01326", signal)).rejects.toThrow("Nobody has measured or predicted");
  vi.stubGlobal("fetch", async () => new Response("", { status: 500 }));
  await expect(loadStructure("4HHB", signal)).rejects.toThrow("is busy right now");
  vi.stubGlobal("fetch", () => Promise.reject(new TypeError("network")));
  await expect(loadStructure("4HHB", signal)).rejects.toThrow("Check your internet");
});

test("finding proteins by name", async () => {
  const ask = answerWith({ search: { results: [entry("P69905", "Hemoglobin", "Bovine"), { primaryAccession: "X" }] } });
  expect(await findProteins('Haemoglobin") OR (x', signal)).toMatchObject([{ accession: "P69905", species: "Cow" }]);
  expect(new URL(ask.mock.calls[0]![0]).searchParams.get("query")).toBe("(hemoglobin or x) AND reviewed:true");
  expect(await findProteins("  ?! ", signal)).toEqual([]);
  expect(ask).toHaveBeenCalledTimes(1);
});

test("small helpers", () => {
  expect(["4hhb", "P69905", "insulin", "ACTB"].map(isStructureId)).toEqual([true, true, false, false]);
  expect([countAtoms("C34 H32 Fe N4 O4"), countAtoms("Zn"), countAtoms("")]).toEqual([43, 1, 0]);
  expect(firstSentence("Binds E. coli lipids in cells. Then more.")).toBe("Binds E. coli lipids in cells.");
});
