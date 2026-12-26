import { expect, test } from "vitest";

import type { Hit, Matches } from "./api";
import { choiceProblem, firstChoice, toCompare, verdict, writeEvalue, writeIdentity } from "./matches";

const hit = (accession: string, species: string, changes: Partial<Hit> = {}): Hit => ({
  accession,
  name: "Insulin",
  species,
  identity: 90,
  coverage: 100,
  evalue: 1e-20,
  ...changes,
});

const matches = (hits: Hit[], query: Partial<Matches["query"]> = {}): Matches => ({
  query: { name: "x", species: null, accession: null, kind: "protein", letters: 30, ...query },
  hits,
  searched_with: "2.16.0",
  function: null,
});

test("the verdict is no surer than the match", () => {
  const say = (changes: Partial<Hit>) => verdict(matches([hit("A", "Guinea pig", changes)]));
  expect(say({ identity: 100 })).toBe("The same as insulin (guinea pig)");
  expect(say({ identity: 100, coverage: 90 })).toBe("Most like insulin (guinea pig)");
  expect(say({ identity: 95, coverage: 20 })).toBe("A part looks like insulin (guinea pig)");
  expect(say({ identity: 30 })).toBe("A part looks like insulin (guinea pig)");
  expect(verdict(matches([]))).toBe("We found no match");

  const same = { identity: 100 };
  const human = hit("H", "Human", same);
  const chimpanzee = hit("C", "Chimpanzee", same);
  expect(verdict(matches([human, chimpanzee]))).toBe("The same as insulin (human) and 1 other species");
  expect(verdict(matches([human, chimpanzee], { accession: "H" }))).toBe(
    "The same as insulin (chimpanzee)",
  );
});

test("the first choice has one match for each other species", () => {
  const hits = ["Human", "Cow", "Cow", "Pig", "Dog", "Cat", "Rat"].map((name, i) => hit(`P${i}`, name));
  expect(firstChoice(matches(hits))).toEqual(["P0", "P1", "P3", "P4"]);
  expect(firstChoice(matches(hits, { species: "Human", accession: "P0" }))).toEqual([
    "P1",
    "P3",
    "P4",
    "P5",
  ]);
});

test("genes are left out of a comparison of proteins", () => {
  const searched = { name: "x", residues: "ACGT" };
  expect(toCompare(matches([]), searched, ["A"])).toEqual([searched, { accession: "A" }]);
  expect(toCompare(matches([], { kind: "dna" }), searched, ["A"])).toEqual([{ accession: "A" }]);
});

test("how many can be compared", () => {
  expect(choiceProblem(matches([]), 0)).toBe("Choose at least one match.");
  expect(choiceProblem(matches([]), 1)).toBeUndefined();
  expect(choiceProblem(matches([]), 20)).toBe("Choose at most 19 matches.");
  expect(choiceProblem(matches([], { kind: "rna" }), 1)).toBe("Choose two matches.");
  expect(choiceProblem(matches([], { kind: "rna" }), 20)).toBeUndefined();
});

test("numbers", () => {
  expect([0, 3.2e-20, 0.4].map(writeEvalue)).toEqual(["0", "3e-20", "0.40"]);
  expect(writeIdentity({ identity: 99.9 })).toBe("99%");
});
