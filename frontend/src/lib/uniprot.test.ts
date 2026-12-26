import { afterEach, expect, test, vi } from "vitest";

import { findProteins, firstSentence, getProtein } from "./uniprot";

const signal = new AbortController().signal;

const INSULIN = {
  primaryAccession: "P01317",
  uniProtkbId: "INS_BOVIN",
  organism: { scientificName: "Bos taurus", commonName: "Bovine" },
  proteinDescription: { recommendedName: { fullName: { value: "Insulin" } } },
  genes: [{ geneName: { value: "INS" }, synonyms: [{ value: "INS1" }] }],
  comments: [
    { commentType: "FUNCTION", texts: [{ value: "Lowers blood sugar (PubMed:1, PubMed:2). It is a hormone" }] },
    {
      commentType: "SUBCELLULAR LOCATION",
      subcellularLocations: [{ location: { value: "Nucleus" } }, { location: { value: "Nucleus, PML body" } }],
    },
    { commentType: "DISEASE", disease: { diseaseId: "Diabetes", description: "Too much sugar." } },
    { commentType: "DISEASE", note: { texts: [{ value: "Only a note." }] } },
  ],
  features: [
    { type: "Signal", location: { start: { value: 1 }, end: { value: 24 } } },
    { type: "Peptide", description: "Insulin B chain", location: { start: { value: 25 }, end: { value: 54 } } },
    { type: "Propeptide", location: { start: {}, end: { value: 60 } } },
  ],
  sequence: { value: "MALW", length: 4 },
  uniProtKBCrossReferences: [
    { properties: [{ key: "Component", value: "Unplaced" }] },
    { properties: [{ key: "Component", value: "Chromosome 29" }] },
  ],
};

function answerWith(body: unknown, init?: ResponseInit) {
  const ask = vi.fn(async (_url: string) => Response.json(body, init));
  vi.stubGlobal("fetch", ask);
  return ask;
}

afterEach(() => vi.unstubAllGlobals());

test("finding genes and proteins by name", async () => {
  const results = [INSULIN, { primaryAccession: "REMOVED" }];
  const ask = answerWith({ results }, { headers: { "X-Total-Results": "812" } });
  const answer = await findProteins('Haemoglobin") OR (x', { most: 25, species: "9913" }, signal);
  expect(answer.total).toBe(812);
  expect(answer.found).toEqual([
    { accession: "P01317", name: "Insulin", species: "Cow", job: "Lowers blood sugar.", gene: "INS", letters: 4 },
  ]);
  const asked = new URL(ask.mock.calls[0]![0]).searchParams;
  expect(asked.get("size")).toBe("25");
  expect(asked.get("query")).toBe(
    '(gene_exact:"hemoglobin or x" OR (hemoglobin or x)) AND reviewed:true AND organism_id:9913',
  );
});

test("a search without words asks nothing", async () => {
  const ask = answerWith({ results: [] });
  expect(await findProteins(" ?! ", { most: 5 }, signal)).toEqual({ found: [], total: 0 });
  expect(ask).not.toHaveBeenCalled();
});

test("everything about one protein", async () => {
  answerWith(INSULIN);
  expect(await getProtein("P01317", signal)).toMatchObject({
    scientificName: "Bos taurus",
    otherGeneNames: ["INS1"],
    chromosome: "Chromosome 29",
    functionText: "Lowers blood sugar. It is a hormone.",
    placesInCell: ["Nucleus"],
    tissues: null,
    diseases: [{ name: "Diabetes", text: "Too much sugar." }],
    // Parts whose ends nobody knows are left out.
    parts: [
      { kind: "Signal", name: "Signal", start: 1, end: 24 },
      { kind: "Peptide", name: "Insulin B chain", start: 25, end: 54 },
    ],
    sequence: "MALW",
  });
});

test("an entry that is missing or was removed", async () => {
  await expect(getProtein("INSULIN", signal)).rejects.toThrow("INSULIN is not a UniProt ID.");
  answerWith({}, { status: 404 });
  await expect(getProtein("P00000", signal)).rejects.toThrow("UniProt has no entry with the ID P00000.");
  answerWith({ primaryAccession: "P00000", entryType: "Inactive" });
  await expect(getProtein("P00000", signal)).rejects.toThrow("UniProt has no entry");
});

test("the first sentence", () => {
  expect(firstSentence("Binds E. coli lipids in cells. Then more.")).toBe("Binds E. coli lipids in cells.");
});
