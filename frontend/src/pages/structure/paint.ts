import type { AtomSpec, GLViewer } from "3dmol";

import type { Part, Structure } from "../../lib/structure/structure";
import { chainColours, confidenceColour, FOLD_COLOURS, METAL_COLOUR } from "./colours";

export type Shape = "ribbon" | "balls";
/** "own" is by chain, or by how sure AlphaFold is for a prediction. */
export type Colouring = "own" | "fold";

export type Look = { shape: Shape; colouring: Colouring; picked: Part | null };

const FADED = 0.35;
const BALL_SIZE = 2.1;
// One ball for each amino acid or DNA letter.
const MIDDLE_ATOMS = [{ atom: "CA" }, { atom: "P" }];
const NON_METALS = new Set("C N O S P H F CL BR I SE B".split(" "));

/** Draw every part in its colour. Parts that are not picked fade. */
export function paint(viewer: GLViewer, structure: Structure, { shape, colouring, picked }: Look) {
  const colours = chainColours(structure);
  viewer.setStyle({}, {});
  for (const part of structure.parts) {
    const opacity = picked === null || picked.id === part.id ? 1 : FADED;
    for (const chain of part.chains) {
      const own = colours.get(chain)!;
      if (part.kind === "ligand") {
        const colorfunc = (atom: AtomSpec) => (isMetal(atom) ? METAL_COLOUR : own);
        viewer.setStyle(
          { lchain: chain },
          { stick: { radius: 0.22, colorfunc, opacity }, sphere: { scale: 0.32, colorfunc, opacity } },
        );
        continue;
      }
      const colorfunc = (atom: AtomSpec) => {
        if (colouring === "fold") return foldColour(atom);
        return structure.isPredicted ? confidenceColour(atom.b ?? 0) : own;
      };
      if (shape === "ribbon") {
        viewer.setStyle({ lchain: chain }, { cartoon: { colorfunc, opacity, arrows: true } });
      } else {
        viewer.setStyle(
          { lchain: chain, or: MIDDLE_ATOMS },
          { sphere: { radius: BALL_SIZE, colorfunc, opacity } },
        );
      }
    }
  }
  viewer.render();
}

function foldColour({ ss }: AtomSpec): string {
  if (ss === "h") return FOLD_COLOURS.helix.colour;
  return ss === "s" ? FOLD_COLOURS.sheet.colour : FOLD_COLOURS.loop.colour;
}

function isMetal({ elem }: AtomSpec): boolean {
  return elem !== undefined && !NON_METALS.has(elem.toUpperCase());
}
