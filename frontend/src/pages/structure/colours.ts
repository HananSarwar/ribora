import type { Structure } from "../../lib/structure/structure";

const CHAIN_COLOURS = [
  "#2BC4FF",
  "#9A76FF",
  "#1FE0A8",
  "#FFC83D",
  "#FF8A3D",
  "#FF6FB5",
  "#7BE04A",
  "#5D7BFF",
];
const LIGAND_COLOURS = ["#FF4662", "#FF9A3D", "#F25CFF"];
export const METAL_COLOUR = "#FFD36B";

export type LegendItem = { colour: string; name: string };

export const FOLD_COLOURS = {
  helix: { colour: "#3D8BFF", name: "Spiral (helix)" },
  sheet: { colour: "#FF6FB5", name: "Flat strand (sheet)" },
  loop: { colour: "#FFB454", name: "Loop" },
};

/** The colours that AlphaFold DB uses for how sure it is, from 0 to 100. */
export const CONFIDENCE_COLOURS = [
  { from: 90, colour: "#0053D6", name: "Very sure" },
  { from: 70, colour: "#65CBF3", name: "Sure" },
  { from: 50, colour: "#FFDB13", name: "Not so sure" },
  { from: 0, colour: "#FF7D45", name: "Unsure" },
];

export function confidenceColour(confidence: number): string {
  return CONFIDENCE_COLOURS.find(({ from }) => confidence >= from)!.colour;
}

/** One colour for each chain, and one for each kind of small molecule. */
export function chainColours({ parts }: Structure): Map<string, string> {
  const colours = new Map<string, string>();
  parts
    .filter(({ kind }) => kind !== "ligand")
    .flatMap(({ chains }) => chains)
    .toSorted()
    .forEach((chain, i) => colours.set(chain, CHAIN_COLOURS[i % CHAIN_COLOURS.length]!));
  parts
    .filter(({ kind }) => kind === "ligand")
    .forEach(({ chains }, i) =>
      chains.forEach((chain) => colours.set(chain, LIGAND_COLOURS[i % LIGAND_COLOURS.length]!)),
    );
  return colours;
}
