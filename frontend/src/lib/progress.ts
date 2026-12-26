import type { Progress, Status } from "./api";

const FIRST_WAIT_MS = 1000;
const LONGEST_WAIT_MS = 10_000;

export function isFinished(status: Status | null): boolean {
  return status !== "queued" && status !== "running";
}

/** When to ask again. With many people ahead nothing changes soon, so we ask less often. */
export function nextWait({
  status,
  ahead,
}: Pick<Progress, "status" | "ahead">): number | undefined {
  if (isFinished(status)) return undefined;
  return Math.min(LONGEST_WAIT_MS, FIRST_WAIT_MS + ahead * 100);
}

/** How much is done, from 0 to 1. A running step counts as half. */
export function share({ steps }: Progress): number {
  if (steps.length === 0) return 0;
  const points = steps.map(({ status }) => (status === "done" ? 1 : status === "running" ? 0.5 : 0));
  return points.reduce<number>((sum, value) => sum + value, 0) / steps.length;
}

const HEADINGS: Record<Status, string> = {
  draft: "The plan waits for you",
  queued: "Waiting to start",
  running: "Running",
  done: "Results are ready",
  stopped: "Stopped",
  failed: "This did not work",
};

export function heading(progress: Progress | undefined, offline: boolean, error?: string): string {
  if (error) return "Not available";
  if (offline) return "Paused";
  if (!progress) return "Loading…";
  return progress.status ? HEADINGS[progress.status] : "Nothing to run";
}
