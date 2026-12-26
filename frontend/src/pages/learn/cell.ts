import type { Lang } from "../../components/StepView";

/** Right, up and towards the viewer, from the middle of the cell. Its edge is at 1. */
export type Place = [x: number, y: number, z: number];

export type PartId = "membrane" | "nucleus" | "er" | "golgi" | "mito" | "vesicle" | "tubule";

export type CellPart = {
  id: PartId;
  name: string;
  place: Place;
  colour: string;
  text: Record<Lang, string>;
};

export const CELL_PARTS: CellPart[] = [
  {
    id: "membrane",
    name: "Cell membrane",
    place: [-0.6, 0.66, 0.3],
    colour: "#FF6FD0",
    text: {
      en: "Controls what goes in and out.",
      ur: "Tay karti hai kya andar aaye, kya bahar jaye.",
    },
  },
  {
    id: "nucleus",
    name: "Nucleus",
    place: [-0.13, 0.1, 0.4],
    colour: "#E445FF",
    text: { en: "Keeps the cell’s DNA.", ur: "Cell ka DNA yahan hota hai." },
  },
  {
    id: "er",
    name: "Endoplasmic reticulum",
    place: [-0.51, -0.2, 0.14],
    colour: "#1FE0A8",
    text: {
      en: "Makes and folds many proteins.",
      ur: "Bohat si proteins banata aur fold karta hai.",
    },
  },
  {
    id: "golgi",
    name: "Golgi apparatus",
    place: [0.4, -0.36, 0.36],
    colour: "#5BE04B",
    text: { en: "Packs proteins and sends them out.", ur: "Proteins ko pack karke bhejta hai." },
  },
  {
    id: "mito",
    name: "Mitochondrion",
    place: [0.654, 0.16, 0.37],
    colour: "#FF9A3D",
    text: {
      en: "Makes most of the cell’s energy.",
      ur: "Cell ki zyada tar energy banata hai.",
    },
  },
  {
    id: "vesicle",
    name: "Vesicle",
    place: [0.521, -0.615, 0.17],
    colour: "#FF4F6E",
    text: { en: "Carries material around the cell.", ur: "Cell ke andar cheezein le jata hai." },
  },
  {
    id: "tubule",
    name: "Microtubules",
    place: [0.3, 0.22, 0.31],
    colour: "#7CC6FF",
    text: { en: "Hold the cell’s shape.", ur: "Cell ki shakal banaye rakhti hain." },
  },
];

export const QUIZ: { right: PartId; question: Record<Lang, string> }[] = [
  { right: "mito", question: { en: "Which part makes energy?", ur: "Energy kaunsa hissa banata hai?" } },
  { right: "nucleus", question: { en: "Which part keeps the DNA?", ur: "DNA kis hisse mein hota hai?" } },
  { right: "golgi", question: { en: "Which part packs proteins?", ur: "Proteins ko pack kaun karta hai?" } },
  {
    right: "membrane",
    question: { en: "Which part controls entry?", ur: "Kaun tay karta hai ke andar kya aaye?" },
  },
  {
    right: "er",
    question: {
      en: "Which part makes and folds proteins?",
      ur: "Proteins kaunsa hissa banata aur fold karta hai?",
    },
  },
];
