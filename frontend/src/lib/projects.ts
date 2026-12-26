import type { ProjectSummary } from "./api";

const STEPS = (count: number) => `${count} ${count === 1 ? "step" : "steps"}`;

/** Where a project stands, and the link that leads on. */
export function describeProject(project: ProjectSummary): { place: string; next: string } {
  const { status, planning, steps } = project;
  switch (status) {
    case "done":
      return { place: `All ${STEPS(steps)} finished`, next: "Open results" };
    case "draft":
      return { place: "Plan is waiting for your approval", next: "Check the plan" };
    case "queued":
      return { place: planning ? "The AI will plan this soon" : "Waiting to start", next: "Follow" };
    case "running":
      return { place: planning ? "The AI is making a plan" : "Running", next: "Follow" };
    case "failed":
      return { place: planning ? "We could not make a plan" : "A step did not work", next: "See why" };
    case "stopped":
      return { place: "Stopped by you", next: "Continue" };
    case null:
      return { place: "Nothing to run yet", next: "Open" };
  }
}

export function describeMaker({ made_by }: ProjectSummary): string {
  return made_by === "ai" ? "Planned by AI" : "By me";
}
