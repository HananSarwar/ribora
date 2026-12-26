import { expect, test } from "vitest";

import type { Progress, Status, StepStatus } from "./api";
import { nextWait, share } from "./progress";

const progress = (status: Status, ahead = 0, ...steps: StepStatus[]): Progress => ({
  project: { id: "1", title: "x", created_at: "" },
  planning: false,
  status,
  ahead,
  steps: steps.map((step) => ({ tool_id: "mafft", status: step, error: null })),
});

test("asks less often when many people are ahead, and stops at the end", () => {
  expect(nextWait(progress("running"))).toBe(1000);
  expect(nextWait(progress("queued", 20))).toBe(3000);
  expect(nextWait(progress("queued", 900))).toBe(10_000);
  for (const status of ["done", "failed", "stopped"] as const) {
    expect(nextWait(progress(status))).toBeUndefined();
  }
});

test("how much is done", () => {
  expect(share(progress("queued"))).toBe(0);
  expect(share(progress("running", 0, "done", "running"))).toBe(0.75);
  expect(share(progress("done", 0, "done", "done"))).toBe(1);
});
