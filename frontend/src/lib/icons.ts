/** Lines of the large icons, drawn in a square of 36. */
export const ICONS = {
  tree: "M3 18h9M12 9v18M12 9h20M12 27h9M21 21v11M21 21h11M21 32h11",
  search: "M25 15a10 10 0 1 1-20 0 10 10 0 0 1 20 0M23 23l9 9M10 15h10M15 10v10",
  question: "M25 15a10 10 0 1 1-20 0 10 10 0 0 1 20 0M23 23l9 9M12 12a3 3 0 1 1 4 3l-1 2M15 20v.1",
  matches: "M4 10h28M4 18h12M20 18h12M4 26h20",
  lines: "M4 9h12M21 9h11M4 18h28M4 27h7M16 27h16",
  cube: "M18 3 31 10v15L18 33 5 25V10zM5 10l13 8 13-8M18 18v15",
  report: "M8 3h14l7 7v23H8zM13 16h11M13 22h11M13 28h7",
  helix: "M10 3c0 10 16 10 16 20 0 4-2 7-4 10M26 3c0 10-16 10-16 20 0 4 2 7 4 10M12 9h12M12 27h12M15 15h6",
  linesToTree: "M4 6h10M4 12h10M4 18h10M19 12h5M24 6v12M24 6h8M24 18h8M4 28h28",
  bars: "M6 32V18h6v14M15 32V8h6v24M24 32V23h6v9M3 32h30",
};

/** Two colours that flow behind an icon, and the colour of its lines. */
export type Tint = { from: string; to: string; line: string };

const LIGHT_LINE = "#ffffff";
const DARK_LINE = "#031427";

export const TINTS = {
  cyan: { from: "#35E0F0", to: "#3B9DFF", line: DARK_LINE },
  sky: { from: "#6CB8FF", to: "#35C7F0", line: DARK_LINE },
  blue: { from: "#2F7BFF", to: "#1746C7", line: LIGHT_LINE },
  teal: { from: "#1B62E0", to: "#0A7FA6", line: LIGHT_LINE },
  indigo: { from: "#3D5BFF", to: "#1B3FB5", line: LIGHT_LINE },
  sea: { from: "#0A7285", to: "#1B62E0", line: LIGHT_LINE },
} satisfies Record<string, Tint>;

export function flowingBackground({ from, to }: Tint): string {
  return `linear-gradient(100deg, ${from}, ${to}, ${from})`;
}
