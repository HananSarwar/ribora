import { inSentence } from "../alignment";
import type { Hit, Matches } from "../api";
import { writeEvalue, writeIdentity } from "../matches";
import type { Draft } from "./document";
import { REFERENCES } from "./references";

const ROWS = 10;

/** The draft for a search with BLAST. */
export function writeSearchReport(title: string, matches: Matches): Draft {
  const { hits } = matches;
  const parts: Draft["parts"] = [
    { id: "method", text: writeMethod(matches) },
    { id: "results", text: writeResults(matches) },
  ];
  if (hits.length > 0) {
    parts.push({
      id: "matches",
      caption: hits.length > ROWS ? `The ${ROWS} best of ${hits.length} matches.` : "The matches.",
      head: ["Species", "Protein", "Match", "Covered", "E-value", "UniProt ID"],
      rows: hits
        .slice(0, ROWS)
        .map((hit) => [
          hit.species,
          hit.name,
          writeIdentity(hit),
          `${hit.coverage}%`,
          writeEvalue(hit.evalue),
          hit.accession,
        ]),
    });
  }
  parts.push({ id: "references", items: [REFERENCES.blast, REFERENCES.uniprot] });
  return { title, parts };
}

function writeMethod({ query, searched_with }: Matches): string {
  const subject = query.accession
    ? `The sequence of ${query.species ? `${inSentence(query.species)} ` : ""}${inSentence(query.name)} (${query.accession}, ${query.letters} letters) was taken from UniProt`
    : `A ${query.kind === "protein" ? "protein" : query.kind.toUpperCase()} sequence of ${query.letters} letters ("${query.name}") was used`;
  const translated = query.kind === "protein" ? "" : " It was translated in all six reading frames.";
  return `${subject}.${translated} Similar proteins were searched with BLAST ${searched_with}. The names of the species were taken from UniProt.`;
}

function writeResults({ query, hits }: Matches): string {
  // An entry always finds itself.
  const others = hits.filter(({ accession }) => accession !== query.accession);
  const best = others[0];
  if (!best) return "No similar protein was found in Swiss-Prot.";
  const count = others.length === 1 ? "One similar protein was" : `${others.length} similar proteins were`;
  return `${count} found. The best match was ${describe(best)}.`;
}

function describe(hit: Hit): string {
  return `${inSentence(hit.name)} from ${inSentence(hit.species)} (${hit.accession}): ${writeIdentity(hit)} of the letters were the same over ${hit.coverage}% of the sequence, with an E-value of ${writeEvalue(hit.evalue)}`;
}
