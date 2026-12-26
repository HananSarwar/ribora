import { ICONS, type Tint, TINTS } from "../../lib/icons";
import { EXAMPLES } from "../home/cards";

export type Kind = "DNA" | "Protein" | "Evolution";

type TemplateLink = { to: string; state?: { question: string } };

export type Template = {
  kind: Kind;
  name: string;
  text: string;
  steps: string[];
  need: string;
  icon: string;
  tint: Tint;
  /** The quickest way. Missing while it is not built yet. */
  use?: TemplateLink;
  /** The same without the AI, if `use` goes through it. */
  byHand?: TemplateLink;
};

export const TEMPLATES: Template[] = [
  {
    kind: "Evolution",
    name: "Compare one protein across animals",
    text: "See how much a protein changed between species.",
    steps: ["Get the sequences (UniProt)", "Line them up (Clustal Omega)", "Draw a tree (FastTree)"],
    need: "A protein name",
    icon: ICONS.tree,
    tint: TINTS.cyan,
    use: { to: "/", state: { question: EXAMPLES.insulin.question } },
    byHand: { to: "/tools/compare" },
  },
  {
    kind: "Protein",
    name: "Identify an unknown sequence",
    text: "Your teacher gave you letters and no name.",
    steps: ["Search for matches (BLAST)", "Read the facts (UniProt)"],
    need: "One sequence",
    icon: ICONS.question,
    tint: TINTS.blue,
    use: { to: "/", state: { question: EXAMPLES.identify.question } },
    byHand: { to: "/tools/similar" },
  },
  {
    kind: "DNA",
    name: "Turn DNA into protein",
    text: "Read a DNA sequence three letters at a time.",
    steps: ["Check the letters", "Translate (DNA calculator)"],
    need: "A DNA sequence",
    icon: ICONS.helix,
    tint: TINTS.teal,
    use: { to: "/tools#dna" },
  },
  {
    kind: "Protein",
    name: "Explore a protein in 3D",
    text: "Turn a protein around and find its parts.",
    steps: ["Find the protein (PDB or AlphaFold DB)", "Open it in 3D (3Dmol.js)"],
    need: "A protein name or ID",
    icon: ICONS.cube,
    tint: TINTS.indigo,
    use: { to: "/tools/3d" },
  },
  {
    kind: "Evolution",
    name: "Tree from my own sequences",
    text: "You already have the sequences and need a tree.",
    steps: ["Line them up (Clustal Omega or MAFFT)", "Draw a tree (FastTree)"],
    need: "Three or more sequences",
    icon: ICONS.linesToTree,
    tint: TINTS.sky,
    use: { to: "/tools/compare" },
  },
  {
    kind: "DNA",
    name: "Compare GC content",
    text: "See which DNA has more G and C.",
    steps: ["Add your sequences", "Count G and C"],
    need: "Two or more DNA sequences",
    icon: ICONS.bars,
    tint: TINTS.sea,
    use: { to: "/tools/gc" },
  },
];
