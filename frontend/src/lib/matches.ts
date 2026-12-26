import { inSentence } from "./alignment";
import type { Hit, Item, Matches } from "./api";

/** The server compares at most this many sequences. */
const MAX_COMPARED = 20;
const FIRST_CHOICE = 4;

/** What the best match says about the sequence, no surer than it is. */
export function verdict({ query, hits }: Matches): string {
  // A UniProt entry finds itself, which says nothing new.
  const others = hits.filter(({ accession }) => accession !== query.accession);
  const best = others[0];
  if (!best) return "We found no match";
  const name = `${inSentence(best.name)} (${inSentence(best.species)})`;
  const same = new Set(others.filter(isSame).map(({ species }) => species));
  // Close relatives often share a protein letter for letter.
  if (same.size > 1) {
    return `The same as ${name} and ${same.size - 1} other species`;
  }
  if (isSame(best)) return `The same as ${name}`;
  if (best.identity >= 40 && best.coverage >= 70) return `Most like ${name}`;
  return `A part looks like ${name}`;
}

function isSame({ identity, coverage }: Hit): boolean {
  return identity === 100 && coverage === 100;
}

/** Good first choices for a comparison: the best match of each of the first few species. */
export function firstChoice({ query, hits }: Matches): string[] {
  const species = new Set([query.species]);
  const chosen: string[] = [];
  for (const hit of hits) {
    if (species.has(hit.species) || hit.accession === query.accession) continue;
    species.add(hit.species);
    chosen.push(hit.accession);
    if (chosen.length === FIRST_CHOICE) break;
  }
  return chosen;
}

/** What to compare: the chosen matches, after the searched sequence if that is a protein. */
export function toCompare({ query }: Matches, searched: Item, chosen: string[]): Item[] {
  const matches = chosen.map((accession) => ({ accession }));
  return query.kind === "protein" ? [searched, ...matches] : matches;
}

export function choiceProblem({ query }: Matches, count: number): string | undefined {
  const total = query.kind === "protein" ? count + 1 : count;
  if (total < 2) return query.kind === "protein" ? "Choose at least one match." : "Choose two matches.";
  if (total > MAX_COMPARED) return `Choose at most ${MAX_COMPARED - (total - count)} matches.`;
  return undefined;
}

/** "3e-20" as people write it, and small whole numbers as they are. */
export function writeEvalue(evalue: number): string {
  return evalue === 0 ? "0" : evalue < 0.01 ? evalue.toExponential(0) : evalue.toFixed(2);
}

export function writeIdentity({ identity }: Pick<Hit, "identity">): string {
  // Round down, so that 100% always means identical.
  return `${Math.floor(identity)}%`;
}
