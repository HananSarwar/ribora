import { expect, test } from "vitest";

import { cleanDna, gcContent, reverseComplement, translate } from "./dna";

test("only DNA letters", () => {
  expect(cleanDna(" atg\nCC ")).toBe("ATGCC");
  expect(["", "AUG", "ATGN", "ATG1"].map(cleanDna)).toEqual([null, null, null, null]);
});

test("GC content", () => {
  expect(["ATGC", "AAAA", "GGC", "ATG"].map(gcContent)).toEqual([50, 0, 100, 33.3]);
});

test("the other strand, read backwards", () => {
  expect(reverseComplement("ATGGCC")).toBe("GGCCAT");
});

test("translation", () => {
  // The start of the human insulin gene.
  expect(translate("ATGGCCCTGTGGATGCGCCTCCTGCCC")).toBe("MALWMRLLP");
  expect(translate("TTTTCTTATTGTTAATAGTGATGG")).toBe("FSYC***W");
  expect(translate("GGGAG")).toBe("G");
  expect(translate("AT")).toBe("");
});
