import { ICONS, type Tint, TINTS } from "../../lib/icons";
import { EXAMPLES } from "../home/cards";

export type ToolCard = {
  job: string;
  text: string;
  give: string;
  get: string;
  tool: string;
  icon: string;
  tint: Tint;
  /** Where to do it. Missing while it is not built yet. */
  to?: string;
  /** What to ask the AI for the same job. */
  question?: string;
};

export const TOOL_CARDS: ToolCard[] = [
  {
    job: "Find a gene or protein",
    text: "Look up any gene or protein by name.",
    give: "a name, like insulin",
    get: "its sequence and facts",
    tool: "UniProt",
    icon: ICONS.search,
    tint: TINTS.teal,
    to: "/tools/search",
  },
  {
    job: "Find similar sequences",
    text: "Have a sequence but do not know what it is? Start here.",
    give: "one sequence",
    get: "a list of matches",
    tool: "BLAST",
    icon: ICONS.matches,
    tint: TINTS.blue,
    to: "/tools/similar",
    question: EXAMPLES.identify.question,
  },
  {
    job: "Compare sequences",
    text: "See which letters are the same and which changed.",
    give: "two or more sequences",
    get: "a lined-up view",
    tool: "Clustal Omega or MAFFT",
    icon: ICONS.lines,
    tint: TINTS.cyan,
    to: "/tools/compare",
    question: EXAMPLES.haemoglobin.question,
  },
  {
    job: "Draw a family tree",
    text: "See which species or proteins are closest.",
    give: "three or more sequences",
    get: "a tree",
    tool: "FastTree",
    icon: ICONS.tree,
    tint: TINTS.sky,
    to: "/tools/compare",
    question: EXAMPLES.insulin.question,
  },
  {
    job: "See a protein in 3D",
    text: "Turn it, zoom in and colour its parts.",
    give: "a protein name or ID",
    get: "a 3D view in your browser",
    tool: "3Dmol.js with PDB and AlphaFold DB",
    icon: ICONS.cube,
    tint: TINTS.indigo,
    to: "/tools/3d",
  },
  {
    job: "Write a report",
    text: "Turn your results into a draft with references.",
    give: "a finished project",
    get: "a draft you can edit",
    tool: "Report writer",
    icon: ICONS.report,
    tint: TINTS.sea,
    to: "/projects",
  },
];

/** Tools with this word anywhere on their card. */
export function findTools(word: string): ToolCard[] {
  const wanted = word.trim().toLowerCase();
  return TOOL_CARDS.filter(({ job, text, give, get, tool }) =>
    [job, text, give, get, tool].join(" ").toLowerCase().includes(wanted),
  );
}
