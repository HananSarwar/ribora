import type { Plan, PlannedProtein, ToolId } from "./api";
import { inSentence } from "./alignment";

export const MIN_PROTEINS = 2;
const MIN_FOR_TREE = 3;

type PlannedStep = { tool: ToolId; title: string; why: string };

/** The steps that run for this many proteins. The server decides the same way. */
export function chooseSteps(
  { task, proteins, aligner, draw_tree }: Plan,
  proteinCount: number,
): PlannedStep[] {
  if (task === "search") return searchSteps(proteins[0]);
  const names = new Set(proteins.map(({ protein }) => protein));
  const subject = names.size === 1 ? `${inSentence([...names][0]!)} sequences` : "sequences";
  const steps: PlannedStep[] = [
    {
      tool: "uniprot",
      title: `Get the ${subject}`,
      why: "We need the exact letters of each protein first.",
    },
    {
      tool: aligner,
      title: "Line the sequences up",
      why: "Puts matching letters under each other.",
    },
  ];
  if (draw_tree && proteinCount >= MIN_FOR_TREE) {
    steps.push({
      tool: "fasttree",
      title: "Draw the family tree",
      why: "Groups the most similar ones together.",
    });
  }
  return steps;
}

/** The species, with the protein added where one species comes more than once. */
export function proteinLabels(proteins: PlannedProtein[]): string[] {
  return proteins.map(({ species, protein }) => {
    const repeated = proteins.filter((other) => other.species === species).length > 1;
    return repeated ? `${species}: ${protein}` : species;
  });
}

/** Without a protein, the question brought its own sequence. */
function searchSteps(protein: PlannedProtein | undefined): PlannedStep[] {
  const steps: PlannedStep[] = [
    {
      tool: "blast",
      title: "Search for matches",
      why: "Compares the sequence with more than 570,000 proteins.",
    },
    {
      tool: "uniprot",
      title: "Read the facts",
      why: "Tells which species the matches are from and what they do.",
    },
  ];
  if (protein) {
    steps.unshift({
      tool: "uniprot",
      title: `Get ${inSentence(protein.species)} ${inSentence(protein.protein)}`,
      why: "We need its exact letters first.",
    });
  }
  return steps;
}
