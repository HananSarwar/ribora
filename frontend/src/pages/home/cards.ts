import type { Card } from "../../components/LinkCard";
import { ICONS, TINTS } from "../../lib/icons";

/** Questions to try. `label` is what the button says. */
export const EXAMPLES = {
  insulin: {
    label: "Compare insulin in mammals",
    question: "Compare human insulin with other mammals and draw a family tree.",
  },
  haemoglobin: {
    label: "Insaan aur gorilla",
    question: "Insaan, chimpanzee aur gorilla ka haemoglobin alpha compare karo.",
  },
  identify: {
    label: "Yeh sequence kis ka hai?",
    question: "Yeh sequence kis protein ka hai aur kis species se hai?\nFVSRHLCGSNLVETLYSVCQDDGFFYIPKD",
  },
};

export const TEMPLATE_CARDS: Card[] = [
  {
    to: "/",
    state: { question: EXAMPLES.insulin.question },
    title: "Compare one protein across animals",
    text: "3 steps: find, line up, draw a tree.",
    icon: ICONS.tree,
    tint: TINTS.cyan,
  },
  {
    to: "/tools/similar",
    title: "Identify an unknown sequence",
    text: "2 steps: search for matches, then read the facts.",
    icon: ICONS.question,
    tint: TINTS.blue,
  },
  {
    to: "/tools/3d",
    title: "Explore a protein in 3D",
    text: "2 steps: find the protein, then open it.",
    icon: ICONS.cube,
    tint: TINTS.indigo,
  },
];

export const TOOL_CARDS: Card[] = [
  {
    to: "/tools/similar",
    title: "Find similar sequences",
    text: "Start with one sequence and get its relatives.",
    icon: ICONS.matches,
    tint: TINTS.teal,
  },
  {
    to: "/tools/compare",
    title: "Compare sequences",
    text: "Line them up and spot the differences.",
    icon: ICONS.lines,
    tint: TINTS.cyan,
  },
  {
    to: "/tools/compare",
    title: "Draw a family tree",
    text: "See which species are closest.",
    icon: ICONS.tree,
    tint: TINTS.sky,
  },
  {
    to: "/tools/3d",
    title: "See a protein in 3D",
    text: "Turn it around in your browser.",
    icon: ICONS.cube,
    tint: TINTS.indigo,
  },
];
