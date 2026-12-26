import { expect, test } from "vitest";

import { changes, describeChange, finishedLength, inSentence, labels, lines, regions, size } from "./alignment";
import type { Row } from "./api";

const row = (aligned: string, extra: Partial<Row> = {}): Row => ({
  sequence_id: aligned,
  name: "Insulin",
  species: "Human",
  accession: "P1",
  aligned,
  ...extra,
});

const human = row("MA-LWMRL", {
  parts: [
    { name: "B chain", start: 2, end: 4 },
    { name: "A chain", start: 6, end: 7 },
  ],
});

test("regions follow the reference across gaps", () => {
  expect(regions(human)).toEqual([
    { name: "B chain", from: 1, to: 5 },
    { name: "A chain", from: 6, to: 8 },
  ]);
  expect(size(regions(human))).toBe(6);
});

test("without parts the whole alignment is one region", () => {
  expect(regions(row("MA-L"))).toEqual([{ name: "Insulin", from: 0, to: 4 }]);
  expect(regions(row("--MA-L--"))[0]).toMatchObject({ from: 2, to: 6 });
  expect(regions(row("MA", { species: null }))[0]!.name).toBe("");
  expect(finishedLength(row("MA-L"))).toBe(3);
});

test("changes are counted in letters of the reference", () => {
  const other = row("MGKL-MRV");
  const [b, a] = regions(human);
  expect(changes(human, other, b!).map(describeChange)).toEqual([
    "A is G at place 1",
    "extra K after place 1",
    "W at place 3 is missing",
  ]);
  expect(changes(human, other, a!).map(describeChange)).toEqual(["L is V at place 2"]);
});

test("rows of the same species are told apart", () => {
  const mouse = (accession: string) => row("M", { species: "Mouse", accession });
  expect(labels([human, mouse("P01325"), mouse("P01326")])).toEqual([
    "Human",
    "Mouse (P01325)",
    "Mouse (P01326)",
  ]);
});

test("long regions are cut into lines", () => {
  const pieces = lines({ name: "x", from: 5, to: 70 });
  expect(pieces.map(({ from, to }) => [from, to])).toEqual([[5, 35], [35, 65], [65, 70]]);
});

test("names inside a sentence", () => {
  expect(["Insulin", "DNA ligase"].map(inSentence)).toEqual(["insulin", "DNA ligase"]);
});
