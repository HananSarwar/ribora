import type { Region } from "../../lib/alignment";
import type { Row } from "../../lib/api";

export type StepId = "sequences" | "similar" | "linedUp" | "tree";
export type Lang = "en" | "ur";

/** What every step compares: each row with the first one, inside the regions. */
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

/** Fixed texts for now. Later the AI writes them for each run. */
export function stepTexts(
  step: StepId,
  { rows, reference, thing, aligner }: Comparison,
): { explain: Record<Lang, string>; why: string } {
  // Pasted sequences need not be from different species.
  const row = rows.every(({ species }) => species) ? "species" : "sequence";
  switch (step) {
    case "sequences":
      if (rows.every(({ accession }) => !accession)) {
        return {
          explain: {
            en: `These are the ${rows.length} sequences you gave us. We compare the others with ${reference}.`,
            ur: `Yeh wo ${rows.length} sequences hain jo aap ne di hain. Hum baqi sab ko ${reference} se compare karte hain.`,
          },
          why: "We used your letters as they are. A result can only be as good as its sequences, so check where yours come from.",
        };
      }
      return {
        explain: {
          en: `These are the ${rows.length} proteins we compared. The ID lets anyone find the same sequence again.`,
          ur: `Yeh wo ${rows.length} proteins hain jin ko humne compare kiya. ID se koi bhi wohi sequence dobara dhoond sakta hai.`,
        },
        why: "UniProt is free and checked by experts, and every entry has an ID that your teacher can look up.",
      };
    case "similar":
      return {
        explain: {
          en: `A higher match means the ${thing} has changed less.`,
          ur: `Match jitna zyada ho, ${thing} utni kam badli hai.`,
        },
        why: "Once the sequences are lined up, we only have to count the places where the letters differ.",
      };
    case "linedUp":
      return {
        explain: {
          en: `Yellow letters are the places where a ${row} differs from ${reference}. A dash means a letter is missing there.`,
          ur: `Peele letters wo jagah hain jahan ${row} ${reference} se alag hai. Dash ka matlab hai ke wahan letter maujood nahi.`,
        },
        why:
          aligner === "MAFFT"
            ? "A tree needs the same positions side by side. MAFFT is fast at lining up many sequences."
            : "A tree needs the same positions side by side. Clustal Omega lines up many sequences at once.",
      };
    case "tree":
      return {
        explain: {
          en:
            row === "species"
              ? "Species that join closer to the right have more similar proteins. This tree shows how alike the proteins are, not the full history of the animals."
              : "Sequences that join closer to the right are more similar. This tree shows how alike the sequences are, not the full history of the living things they come from.",
          ur:
            row === "species"
              ? "Jo species right side ke qareeb milti hain un ki protein zyada milti julti hai. Yeh tree sirf protein ki similarity dikhata hai, janwaron ki poori history nahi."
              : "Jo sequences right side ke qareeb milti hain wo zyada milti julti hain. Yeh tree sirf sequences ki similarity dikhata hai, jandaron ki poori history nahi.",
        },
        why: `FastTree turns lined-up sequences into a tree and works well for small class projects. It does not say where the tree begins, so we start the drawing halfway between the two most different ${thing}s.`,
      };
  }
}
