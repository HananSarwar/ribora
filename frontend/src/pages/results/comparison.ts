import { inSentence, labels, type Region, regions, size } from "../../lib/alignment";
import type { Alignment, Row } from "../../lib/api";
import { TOOL_NAMES } from "../../lib/tools";

/** What the Results and Report screens show: each row next to the first, inside the regions. */
export type Comparison = {
  rows: Row[];
  names: string[];
  /** The first name, written for inside a sentence. */
  reference: string;
  thing: "protein" | "sequence";
  aligner: string;
  regions: Region[];
  total: number;
};

export function makeComparison({ result, settings, tool_id }: Alignment): Comparison {
  const { rows } = result;
  const reference = rows[0]!;
  const names = labels(rows);
  const parts = regions(reference);
  return {
    rows,
    names,
    // A name the user typed stays as it is.
    reference: reference.species ? inSentence(names[0]!) : names[0]!,
    thing: (settings.kind ?? "protein") === "protein" ? "protein" : "sequence",
    aligner: TOOL_NAMES[tool_id],
    regions: parts,
    total: size(parts),
  };
}
