import type { Lang } from "../../components/StepView";
import type { Part, PartKind, Structure } from "./structure";

const UNITS: Record<PartKind, [one: string, many: string]> = {
  protein: ["amino acid", "amino acids"],
  nucleic: ["letter", "letters"],
  ligand: ["atom", "atoms"],
};

const KIND_TEXTS: Record<PartKind, Record<Lang, string>> = {
  protein: { en: "A protein chain.", ur: "Yeh protein ki chain hai." },
  nucleic: { en: "A strand of DNA or RNA.", ur: "Yeh DNA ya RNA ki strand hai." },
  ligand: {
    en: "A small molecule or atom that sits in the protein.",
    ur: "Yeh chota molecule ya atom hai jo protein mein baitha hai.",
  },
};

// Loose ends of a protein are often missing.
const MOSTLY_COMPLETE = 0.8;

export function writeSize({ kind, size }: Part): string {
  return `${size} ${UNITS[kind][size === 1 ? 0 : 1]}`;
}

/** A short text about the whole structure, or about one part of it. */
export function describe(structure: Structure, part: Part | null): Record<Lang, string> {
  if (part) {
    const copies = part.chains.length;
    const kind = KIND_TEXTS[part.kind];
    return {
      en: `${kind.en} ${copies === 1 ? `One copy with ${writeSize(part)}.` : `${copies} copies with ${writeSize(part)} each.`}`,
      ur: `${kind.ur} ${copies === 1 ? `Aik copy, ${writeSize(part)}.` : `${copies} copies, har aik mein ${writeSize(part)}.`}`,
    };
  }
  const chains = structure.parts
    .filter(({ kind }) => kind !== "ligand")
    .reduce((total, one) => total + one.chains.length, 0);
  const { species, isPredicted, coverage } = structure;
  const isPiece = !isPredicted && coverage < MOSTLY_COMPLETE;
  const percent = `${Math.round(100 * coverage)}%`;
  return {
    en: [
      species && `From: ${species}.`,
      isPredicted
        ? `${coverage > 0 ? "Only a small piece of this shape was measured" : "Nobody has measured this shape yet"}, so this is a prediction by AlphaFold.`
        : `You see ${chains} ${chains === 1 ? "chain" : "chains"}, measured in a laboratory.`,
      isPiece && `Only ${percent} of the whole protein was measured.`,
    ]
      .filter(Boolean)
      .join(" "),
    ur: [
      species && `Species: ${species}.`,
      isPredicted
        ? `${coverage > 0 ? "Is ki shape ka sirf chota hissa measure hua hai" : "Is ki shape abhi kisi ne measure nahi ki"}, is liye yeh AlphaFold ka andaza hai.`
        : `Yahan ${chains} ${chains === 1 ? "chain hai" : "chains hain"}, jo laboratory mein measure ki gayi.`,
      isPiece && `Poori protein ka sirf ${percent} hissa measure hua hai.`,
    ]
      .filter(Boolean)
      .join(" "),
  };
}
