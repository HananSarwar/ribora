import type { Alignment, Project } from "../../lib/api";
import type { RunNames } from "./texts";

/** A run that has results to compare. */
export type FinishedRun = { project: Project; alignment: Alignment };

export function nameRuns(isByAi: boolean): RunNames {
  return { first: isByAi ? "AI run" : "First run", own: "My run" };
}
