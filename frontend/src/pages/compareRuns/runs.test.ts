import { expect, test } from "vitest";

import type { Row } from "../../lib/api";
import { compareRuns, isAgreed } from "./runs";
import { explainDifferences, writeTitle } from "./texts";

const row = (species: string, aligned: string, changes: Partial<Row> = {}): Row => ({
  sequence_id: `${species} ${aligned}`,
  name: "Insulin",
  species,
  accession: `ID-${species}`,
  parts: [],
  aligned,
  ...changes,
});

const HUMAN = row("Human", "MFVNQHR", { parts: [{ name: "B chain", start: 2, end: 6 }] });
const PIG = row("Pig", "MFVNQAR");
const COW = row("Cow", "MFVNAAR");
const NAMES = { first: "AI run", own: "Your run" };

test("the same sequences with the same result", () => {
  const comparison = compareRuns([HUMAN, PIG, COW], [HUMAN, COW, PIG])!;
  expect(comparison.reference).toBe("Human");
  // In the order of the first run.
  expect(comparison.pairs.map(({ name, first, own }) => [name, first, own])).toEqual([
    ["Pig", 80, 80],
    ["Cow", 60, 60],
  ]);
  expect(writeTitle(comparison, NAMES)).toBe("Your run and the AI run agree on everything");
  expect(explainDifferences(comparison, NAMES, true)).toContain("Two different tools gave the same");
  expect(explainDifferences(comparison, NAMES, false)).toContain("The same tool");
});

test("a sequence that the user added and one they left out", () => {
  const mouse = row("Mouse", "MFKKAAR", { accession: null, species: null, name: "Mouse" });
  const comparison = compareRuns([HUMAN, PIG, COW], [HUMAN, PIG, mouse])!;
  expect(comparison.pairs.map((pair) => [pair.name, isAgreed(pair)])).toEqual([
    ["Pig", true],
    ["Cow", false],
    ["Mouse", false],
  ]);
  expect(comparison.pairs[2]).toMatchObject({ first: null, own: 20 });
  expect(comparison.pairs[2]!.letters).toEqual({ above: "FVNQH", below: "FKKAA" });
  // There is nothing of the user's to look at.
  expect(comparison.pairs[1]!.letters).toBeNull();
  expect(writeTitle(comparison, NAMES)).toBe("Your run and the AI run agree on 1 of 3");
  expect(explainDifferences(comparison, NAMES, false)).toBe(
    "You added mouse, which the AI run did not include. You left out cow.",
  );
});

test("pasted letters of an entry are the same sequence", () => {
  const pasted = (name: string, aligned: string) =>
    row(name, aligned, { accession: null, species: null, name, parts: [] });
  const comparison = compareRuns([HUMAN, PIG], [pasted("p", "MFVNQAR"), pasted("h", "MFVNQHR")])!;
  // Also with the reference in another place, and counted in its finished part.
  expect(comparison.pairs.map(({ first, own }) => [first, own])).toEqual([[80, 80]]);
});

test("another way to line up", () => {
  const comparison = compareRuns(
    [row("Human", "MFVN"), row("Pig", "MFV-")],
    [row("Human", "MFVN"), row("Pig", "M-FV")],
  )!;
  expect(comparison.pairs[0]).toMatchObject({ first: 75, own: 25 });
  expect(explainDifferences(comparison, NAMES, true)).toBe(
    "The match of pig is different, because the letters were lined up in another way.",
  );
});

test("without the same reference there is nothing to compare", () => {
  expect(compareRuns([HUMAN, PIG], [PIG, COW])).toBeNull();
});
