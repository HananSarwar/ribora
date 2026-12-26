import { expect, test } from "vitest";

import { makeComparison } from "../../pages/results/comparison";
import type { Alignment, Matches, Row, Tree } from "../api";
import { writeComparisonReport } from "./comparisonReport";
import { type Draft, makeDocument, type ReportChanges, writeByline } from "./document";
import { REFERENCES } from "./references";
import { writeSearchReport } from "./searchReport";
import { joinNames } from "../sentences";

const row = (species: string | null, aligned: string, name = "Insulin"): Row => ({
  sequence_id: `${species} ${name}`,
  name,
  species,
  accession: species && `ID-${species}`,
  parts: species ? [{ name: "B chain", start: 2, end: 6 }] : [],
  aligned,
});

const align = (rows: Row[], changes: Partial<Alignment> = {}): Alignment => ({
  id: "1",
  tool_id: "clustalo",
  tool_version: "1.2.4",
  settings: { kind: "protein" },
  result: { rows },
  ...changes,
});

const TREE: Tree = {
  id: "2",
  tool_version: "2.1.11",
  result: { newick: "(4:0.23,(0:0.0,1:0.02):0.08,(2:0.03,3:0.11):0.06);" },
};

const ANIMALS = [
  row("Human", "MFVNQHR"),
  row("Chimpanzee", "MFVNQHR"),
  row("Pig", "MFVNQAR"),
  row("Cow", "MFVNAAR"),
  row("Mouse", "MFKKAAR", "Insulin-2"),
];

const write = (alignment: Alignment, tree: Tree | null) =>
  writeComparisonReport("Insulin", makeComparison(alignment), alignment, tree);

const textOf = (draft: Draft, id: "method" | "results") => {
  const part = draft.parts.find((one) => one.id === id)!;
  return "text" in part ? part.text : "";
};

test("a comparison of UniProt entries", () => {
  const draft = write(align(ANIMALS), TREE);
  expect(textOf(draft, "method")).toBe(
    "The insulin sequences of human (ID-Human), chimpanzee (ID-Chimpanzee), pig (ID-Pig), cow (ID-Cow) and mouse (ID-Mouse) were taken from UniProt. " +
      "They were aligned with Clustal Omega 1.2.4. " +
      "A tree was drawn from the alignment with FastTree 2.1.11, using the LG model, and rooted at its midpoint. " +
      "Differences from human were counted in the finished protein (5 positions), not in the parts that the body cuts off.",
  );
  expect(textOf(draft, "results")).toBe(
    "Chimpanzee had the same letters as human. " +
      "Pig differed from human at 1 of 5 positions, cow at 2 and mouse at 4. " +
      "In the tree, human grouped with chimpanzee and pig grouped with cow.",
  );
  expect(draft.parts.at(-1)).toMatchObject({
    items: [REFERENCES.lgModel, REFERENCES.fasttree, REFERENCES.clustalo, REFERENCES.uniprot],
  });
});

test("the user's own DNA, without a tree", () => {
  const rows = [row(null, "ATGC", "My gene"), row(null, "ATGA", "Other")];
  const draft = write(align(rows, { tool_id: "mafft", settings: { kind: "dna" } }), null);
  expect(textOf(draft, "method")).toBe(
    "The DNA sequences of My gene and Other were added by hand. They were aligned with MAFFT 1.2.4. " +
      "Differences from My gene were counted at 4 positions of the alignment.",
  );
  expect(textOf(draft, "results")).toBe("Other differed from My gene at 1 of 4 positions.");
  expect(draft.parts.map(({ id }) => id)).toEqual(["method", "results", "alignment", "references"]);
  expect(draft.parts.at(-1)).toMatchObject({ items: [REFERENCES.mafft] });
});

test("different proteins have no name in common", () => {
  const rows = [row("Human", "MFVNQHR", "Hemoglobin"), row("Human", "MFVNQHR", "Myoglobin")];
  expect(textOf(write(align(rows), null), "method")).toContain("The protein sequences of human");
});

test("a long alignment shows its first part", () => {
  const long = [row(null, "A".repeat(500), "a"), row(null, "A".repeat(500), "b")];
  const part = write(align(long), null).parts.find(({ id }) => id === "alignment");
  expect(part).toMatchObject({ caption: expect.stringContaining("(the first part)") });
  expect(part && "blocks" in part && part.blocks).toHaveLength(4);
});

const MATCHES: Matches = {
  query: { name: "Unknown", species: null, accession: null, kind: "protein", letters: 30 },
  hits: [
    { accession: "P01329", name: "Insulin", species: "Guinea pig", identity: 100, coverage: 100, evalue: 2e-17 },
    { accession: "P06306", name: "Insulin", species: "Cat", identity: 68.9, coverage: 97, evalue: 4e-9 },
  ],
  searched_with: "2.16.0, Swiss-Prot 2026_04",
  function: null,
};

test("a search", () => {
  const draft = writeSearchReport("Mystery", MATCHES);
  expect(textOf(draft, "method")).toBe(
    'A protein sequence of 30 letters ("Unknown") was used. Similar proteins were searched with BLAST 2.16.0, Swiss-Prot 2026_04. The names of the species were taken from UniProt.',
  );
  expect(textOf(draft, "results")).toBe(
    "2 similar proteins were found. The best match was insulin from guinea pig (P01329): 100% of the letters were the same over 100% of the sequence, with an E-value of 2e-17.",
  );
});

test("a search with a UniProt entry does not count the entry itself", () => {
  const query = { ...MATCHES.query, name: "Insulin", species: "Guinea pig", accession: "P01329" };
  const draft = writeSearchReport("x", { ...MATCHES, query });
  expect(textOf(draft, "method")).toContain("The sequence of guinea pig insulin (P01329, 30 letters)");
  expect(textOf(draft, "results")).toContain("One similar protein was found. The best match was insulin from cat");
});

test("a search without matches has no table", () => {
  const draft = writeSearchReport("x", { ...MATCHES, hits: [] });
  expect(draft.parts.map(({ id }) => id)).toEqual(["method", "results", "references"]);
});

const UNCHANGED: ReportChanges = { title: null, byline: null, method: null, results: null, hidden: [] };

test("changes replace the draft, and figures are numbered again", () => {
  const draft = write(align(ANIMALS), TREE);
  const headings = (changes: Partial<ReportChanges>) =>
    makeDocument(draft, "Sana", { ...UNCHANGED, ...changes }).parts.map(({ heading }) => heading.slice(0, 9));
  expect(headings({})).toEqual(["Method", "Results", "Figure 1.", "Figure 2.", "Reference"]);
  expect(headings({ hidden: ["alignment", "method"] })).toEqual(["Results", "Figure 1.", "Reference"]);

  const changed = makeDocument(draft, "Sana", { ...UNCHANGED, title: "Mine", results: "" });
  expect([changed.title, changed.byline]).toEqual(["Mine", "Sana"]);
  // An empty text is a choice too.
  expect(changed.parts[1]).toMatchObject({ text: "" });
});

test("small helpers", () => {
  expect([[], ["a"], ["a", "b"], ["a", "b", "c"]].map(joinNames)).toEqual(["", "a", "a and b", "a, b and c"]);
  expect(writeByline({ name: "Sana", roll_no: "BI-21" })).toBe("Sana, BI-21, [COURSE]");
  expect(writeByline({ name: "Sana", roll_no: null })).toBe("Sana, [ROLL NUMBER], [COURSE]");
});
