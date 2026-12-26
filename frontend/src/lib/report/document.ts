/** The parts a user can leave out. */
export type PartId = "method" | "results" | "alignment" | "tree" | "matches" | "references";

export const PART_NAMES: Record<PartId, string> = {
  method: "Method",
  results: "Results",
  alignment: "Alignment figure",
  tree: "Tree figure",
  matches: "Table of matches",
  references: "References",
};

/** One row of an alignment, and the row above that it is compared with. */
export type AlignedRow = { name: string; letters: string; other: string };

type Content =
  | { id: "method" | "results"; text: string }
  /** Blocks of rows, each as wide as a page. */
  | { id: "alignment"; caption: string; blocks: AlignedRow[][] }
  | { id: "tree"; caption: string; newick: string; names: string[] }
  | { id: "matches"; caption: string; head: string[]; rows: string[][] }
  | { id: "references"; items: string[] };

/** What the website writes from the results. */
export type Draft = { title: string; parts: Content[] };

export type Part = Content & { heading: string };

/** A finished report. The screen and the Word file both show this. */
export type ReportDocument = { title: string; byline: string; parts: Part[] };

/** Changes by the user. Null, or missing, means that the draft stays. */
export type ReportChanges = {
  title: string | null;
  byline: string | null;
  method: string | null;
  results: string | null;
  hidden: PartId[];
};

export function makeDocument(draft: Draft, byline: string, changes: ReportChanges): ReportDocument {
  let figures = 0;
  const parts = draft.parts
    .filter(({ id }) => !changes.hidden.includes(id))
    .map((part): Part => {
      switch (part.id) {
        case "method":
        case "results":
          return {
            ...part,
            text: changes[part.id] ?? part.text,
            heading: PART_NAMES[part.id],
          };
        case "alignment":
        case "tree":
          // Numbered without the ones that were left out.
          figures += 1;
          return { ...part, heading: `Figure ${figures}. ${part.caption}` };
        case "matches":
          return { ...part, heading: `Table 1. ${part.caption}` };
        case "references":
          return { ...part, heading: PART_NAMES.references };
      }
    });
  return {
    title: changes.title ?? draft.title,
    byline: changes.byline ?? byline,
    parts,
  };
}

/** The first line of a report. What is in brackets is for the student to fill in. */
export function writeByline(account: { name: string; roll_no: string | null }): string {
  return [account.name, account.roll_no ?? "[ROLL NUMBER]", "[COURSE]"].join(", ");
}
