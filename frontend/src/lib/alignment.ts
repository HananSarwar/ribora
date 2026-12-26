import type { Row } from "./api";

/** A stretch of alignment columns, from `from` up to but not including `to`. */
export type Region = { name: string; from: number; to: number };

/** A letter that differs. `place` counts letters of the reference inside the region. */
export type Change = { place: number; from: string; to: string };

/** Species names, with the UniProt ID added where two rows would read the same. */
export function labels(rows: Row[]): string[] {
  const names = rows.map((row) => row.species ?? row.name);
  return names.map((name, i) => {
    const repeated = names.filter((other) => other === name).length > 1;
    return repeated ? `${name} (${rows[i]!.accession ?? i + 1})` : name;
  });
}

/** Where the finished protein of the reference sits. Without parts, the whole alignment. */
export function regions(reference: Row): Region[] {
  const columns = [...reference.aligned].flatMap((letter, i) => (letter === "-" ? [] : [i]));
  const parts = reference.parts ?? [];
  if (parts.length === 0) {
    // The user's own sequence has no parts to name.
    const name = reference.species ? reference.name : "";
    // Only as far as the reference goes: it may be a piece of a longer protein.
    return [{ name, from: columns[0]!, to: columns.at(-1)! + 1 }];
  }
  return parts.map((part) => ({
    name: part.name,
    from: columns[part.start - 1]!,
    to: columns[part.end - 1]! + 1,
  }));
}

export function changes(reference: Row, row: Row, region: Region): Change[] {
  const found: Change[] = [];
  let place = 0;
  for (let i = region.from; i < region.to; i++) {
    const from = reference.aligned[i]!;
    const to = row.aligned[i]!;
    if (from !== "-") place++;
    if (from !== to) found.push({ place, from, to });
  }
  return found;
}

export function describeChange({ place, from, to }: Change): string {
  if (to === "-") return `${from} at place ${place} is missing`;
  if (from === "-") return `extra ${to} after place ${place}`;
  return `${from} is ${to} at place ${place}`;
}

/** Per cent of the letters that are the same, rounded down so that 100 always means identical. */
export function matchPercent(reference: Row, row: Row, list: Region[]): number {
  const total = size(list);
  const different = list.flatMap((region) => changes(reference, row, region)).length;
  return Math.floor((100 * (total - different)) / total);
}

export function size(list: Region[]): number {
  return list.reduce((total, region) => total + region.to - region.from, 0);
}

/** How many letters of the finished protein this row has. */
export function finishedLength(row: Row): number {
  const parts = row.parts ?? [];
  return parts.length > 0
    ? parts.reduce((total, part) => total + part.end - part.start + 1, 0)
    : fullLength(row);
}

export function fullLength(row: Row): number {
  return row.aligned.replaceAll("-", "").length;
}

/** Cut a region into pieces short enough for one line. */
export function lines(region: Region, width = 30): Region[] {
  const pieces: Region[] = [];
  for (let from = region.from; from < region.to; from += width) {
    pieces.push({ name: region.name, from, to: Math.min(from + width, region.to) });
  }
  return pieces;
}

/** Write a name inside a sentence: "Insulin" becomes "insulin", "DNA ligase" stays. */
export function inSentence(name: string): string {
  return /^[A-Z][a-z]/.test(name) ? name[0]!.toLowerCase() + name.slice(1) : name;
}
