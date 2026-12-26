import type { ToolId } from "./api";

/** The names people know the tools by. */
export const TOOL_NAMES: Record<ToolId, string> = {
  uniprot: "UniProt",
  blast: "BLAST",
  clustalo: "Clustal Omega",
  mafft: "MAFFT",
  fasttree: "FastTree",
};
