import type { Card } from "../../components/LinkCard";

const TREE = "M3 18h9M12 9v18M12 9h20M12 27h9M21 21v11M21 21h11M21 32h11";
const SEARCH = "M25 15a10 10 0 1 1-20 0 10 10 0 0 1 20 0M23 23l9 9M10 15h10M15 10v10";
const CUBE = "M18 3 31 10v15L18 33 5 25V10zM5 10l13 8 13-8M18 18v15";
const LINES = "M4 9h12M21 9h11M4 18h28M4 27h7M16 27h16";
const DARK = "#031427";

export const EXAMPLES = [
  {
    label: "Compare insulin in mammals",
    question: "Compare human insulin with other mammals and draw a family tree.",
  },
  {
    label: "Insaan aur gorilla",
    question: "Insaan, chimpanzee aur gorilla ka haemoglobin alpha compare karo.",
  },
  {
    label: "Yeh sequence kis ka hai?",
    question: "Yeh sequence kis protein ka hai aur kis species se hai?\nFVSRHLCGSNLVETLYSVCQDDGFFYIPKD",
  },
];

export const TEMPLATES: Card[] = [
  {
    to: "/",
    state: { question: EXAMPLES[0]!.question },
    title: "Compare one protein across animals",
    text: "3 steps: find, line up, draw a tree.",
    icon: TREE,
    colours: ["#35E0F0", "#3B9DFF"],
    iconColour: DARK,
  },
  {
    to: "/tools/similar",
    title: "Identify an unknown sequence",
    text: "2 steps: search for matches, then read the facts.",
    icon: SEARCH,
    colours: ["#2F7BFF", "#1746C7"],
  },
  {
    to: "/templates",
    title: "Explore a protein in 3D",
    text: "2 steps: find the protein, then open it.",
    icon: CUBE,
    colours: ["#3D5BFF", "#1B3FB5"],
  },
];

export const TOOLS: Card[] = [
  {
    to: "/tools/similar",
    title: "Find similar sequences",
    text: "Start with one sequence and get its relatives.",
    icon: SEARCH,
    colours: ["#1B62E0", "#0A7FA6"],
  },
  {
    to: "/tools/compare",
    title: "Compare sequences",
    text: "Line them up and spot the differences.",
    icon: LINES,
    colours: ["#35E0F0", "#3B9DFF"],
    iconColour: DARK,
  },
  {
    to: "/tools/compare",
    title: "Draw a family tree",
    text: "See which species are closest.",
    icon: TREE,
    colours: ["#6CB8FF", "#35C7F0"],
    iconColour: DARK,
  },
  {
    to: "/tools",
    title: "See a protein in 3D",
    text: "Turn it around in your browser.",
    icon: CUBE,
    colours: ["#3D5BFF", "#1B3FB5"],
  },
];
