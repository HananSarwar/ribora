import { expect, test } from "vitest";

import type { ProjectSummary } from "./api";
import { describeMaker, describeProject } from "./projects";

const project = (changes: Partial<ProjectSummary>): ProjectSummary => ({
  id: "1",
  title: "Insulin",
  created_at: "",
  made_by: "ai",
  status: "done",
  planning: false,
  steps: 3,
  ...changes,
});

test("where a project stands", () => {
  const place = (changes: Partial<ProjectSummary>) => describeProject(project(changes)).place;
  expect(place({})).toBe("All 3 steps finished");
  expect(place({ steps: 1 })).toBe("All 1 step finished");
  expect(place({ status: "running", planning: true })).toBe("The AI is making a plan");
  expect(place({ status: "running" })).toBe("Running");
  expect(place({ status: null })).toBe("Nothing to run yet");
});

test("who made it", () => {
  expect(describeMaker(project({}))).toBe("Planned by AI");
  expect(describeMaker(project({ made_by: "user" }))).toBe("By me");
});
