import {
  changes,
  labels,
  lines,
  matchPercent,
  type Region,
  regions as findRegions,
} from "../../lib/alignment";
import type { Row } from "../../lib/api";

/** One sequence in both runs. A match is per cent, or null if the run does not have it. */
export type PairedRow = {
  id: string;
  name: string;
  first: number | null;
  own: number | null;
  /** The lined-up letters to look at, if the runs do not agree. */
  letters: { above: string; below: string } | null;
};

export type RunComparison = {
  /** What both runs are compared with. */
  reference: string;
  pairs: PairedRow[];
};

type MatchedRow = { row: Row; name: string; match: number; reference: Row; regions: Region[] };

/**
 * Put the results of two runs next to each other. Null if the user left out the sequence
 * that the first run compares with, because then their matches mean something else.
 */
export function compareRuns(first: Row[], own: Row[]): RunComparison | null {
  const reference = first[0]!;
  const ownReference = own.find((row) => isSame(row, reference));
  if (!ownReference) return null;

  const firstRows = matchRows(first, reference);
  // Both count in the same stretch, also when the user pasted the letters without its parts.
  const ownRows = matchRows(own, { ...ownReference, parts: reference.parts });
  const pairs = firstRows.map((one) =>
    makePair(one, ownRows.find(({ row }) => isSame(row, one.row))),
  );
  const added = ownRows
    .filter(({ row }) => !first.some((one) => isSame(one, row)))
    .map((one) => makePair(undefined, one));
  return { reference: labels(first)[0]!, pairs: [...pairs, ...added] };
}

const letters = (row: Row) => row.aligned.replaceAll("-", "");

/** The same entry of UniProt, or the same letters under any name. */
function isSame(a: Row, b: Row): boolean {
  return (a.accession !== null && a.accession === b.accession) || letters(a) === letters(b);
}

/** Every row but the reference, with how well it matches. */
function matchRows(rows: Row[], reference: Row): MatchedRow[] {
  const names = labels(rows);
  const regions = findRegions(reference);
  return rows.flatMap((row, i) =>
    isSame(row, reference)
      ? []
      : [{ row, name: names[i]!, match: matchPercent(reference, row, regions), reference, regions }],
  );
}

function makePair(first: MatchedRow | undefined, own: MatchedRow | undefined): PairedRow {
  const shown = (first ?? own)!;
  return {
    id: shown.row.sequence_id,
    name: shown.name,
    first: first?.match ?? null,
    own: own?.match ?? null,
    letters: own && own.match !== first?.match ? firstDifferentLine(own) : null,
  };
}

/** The first line of the alignment in which a row differs from the reference. */
function firstDifferentLine({ row, reference, regions }: MatchedRow): PairedRow["letters"] {
  const line = regions
    .flatMap((region) => lines(region))
    .find((piece) => changes(reference, row, piece).length > 0);
  if (!line) return null;
  return {
    above: reference.aligned.slice(line.from, line.to),
    below: row.aligned.slice(line.from, line.to),
  };
}

export const isAgreed = ({ first, own }: PairedRow) => first === own;
