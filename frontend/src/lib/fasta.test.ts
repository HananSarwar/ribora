import { expect, test } from "vitest";

import { read as readWithin, readDna, write } from "./fasta";

const read = (text: string) => readWithin(text, { fewest: 2, most: 20 });

test("reads names, letters and UniProt IDs in any mix", () => {
  const text = ">Guinea_pig\r\nfvsr hl\r\nCG-S*\n\nP01308, p01315\n>Cow\nP01317\n> Pig\nFVNQ\n";
  expect(read(text)).toEqual({
    items: [
      { name: "Guinea pig", residues: "FVSRHLCGS*" },
      { accession: "P01308" },
      { accession: "P01315" },
      { accession: "P01317" },
      { name: "Pig", residues: "FVNQ" },
    ],
  });
});

test("shortens the headers of UniProt files", () => {
  const text = ">sp|P01308|INS_HUMAN Insulin OS=Homo sapiens OX=9606\nMALW\n>\nMALW";
  expect(read(text).items).toEqual([
    { name: "INS_HUMAN", residues: "MALW" },
    { name: "unnamed", residues: "MALW" },
  ]);
});

test.each([
  ["  \n", "Paste your sequences, or press Use example."],
  ["FVNQ\nFVNQ", "The first line needs a name. Start it with > like >Human."],
  ["P01308\nFVNQ", "FVNQ needs a name above it. Start it with > like >Human."],
  ["P01308\nP9999X", "P9999X is not a UniProt ID. An ID looks like P01308."],
  [">Human\nFVNQ", "Add at least one more sequence to compare."],
  ["P01308", "Add at least one more sequence to compare."],
  [`>A\n${"M".repeat(1501)}\n>B\nM`, "A has 1501 letters. The most we can take is 1500."],
  [">A\nMALW\n".repeat(21), "These are 21 sequences. The most we can take is 20."],
])("explains what is missing in %j", (text, problem) => {
  expect(read(text)).toEqual({ items: [], problem, fix: undefined });
});

test.each([
  [">A\nMALW\n>B\n>C\nMALW", "B has no letters under its name.", ">A\nMALW\n>C\nMALW"],
  [">A\nMA7L*W\n>C_c\nMALW", "A has a character that is not a letter: 7", ">A\nMALW\n>C_c\nMALW"],
  ["P01308\nP01315\nP01308", "P01308 is there twice.", "P01308\nP01315"],
])("offers to fix %j", (text, problem, fixed) => {
  const reading = read(text);
  expect(reading.problem).toBe(problem);
  expect(reading.fix!.text.split("\n").toSorted()).toEqual(fixed.split("\n").toSorted());
  expect(read(reading.fix!.text).problem).toBeUndefined();
});

test("writes what it can read", () => {
  const text = "P01308\n>Pig\nFVNQ";
  expect(write([{ accession: "P01308" }, { name: "Pig", residues: "FVNQ" }])).toBe(text);
});

test("a search takes exactly one sequence", () => {
  const one = (text: string) => readWithin(text, { fewest: 1, most: 1 });
  expect(one("P01308").items).toEqual([{ accession: "P01308" }]);
  expect(one("P01308\nP01315").problem).toBe("These are 2 sequences. The most we can take is 1.");
});

test("DNA only", () => {
  expect(readDna(">a\natg\n>b\nGGC").sequences).toEqual([
    { name: "a", dna: "ATG" },
    { name: "b", dna: "GGC" },
  ]);
  expect(readDna(">a\nATG\n>b\nMALW").problem).toBe("b is not DNA. Use only A, T, G and C.");
  expect(readDna(">a\nATG\nP01308").problem).toBe("P01308 is not DNA. Use only A, T, G and C.");
  expect(readDna("").problem).toBe("Paste your sequences, or press Use example.");
});
