import { expect, test } from "vitest";

import type { HistoryEvent } from "./api";
import { describeEvent, groupByDay, nextStep } from "./history";

const event = (changes: Partial<HistoryEvent>): HistoryEvent => ({
  id: "1",
  project_id: "p",
  project_title: "Insulin",
  tool_id: "clustalo",
  tool_version: "1.2.4",
  run_by: "user",
  status: "done",
  error: null,
  finished_at: "2026-12-26T10:00:00",
  count: 5,
  question: null,
  order: "given",
  is_facts: false,
  ...changes,
});

test("what happened", () => {
  expect(describeEvent(event({}))).toEqual({
    title: "Lined up 5 sequences",
    note: "Clustal Omega 1.2.4. Normal settings.",
  });
  const say = (changes: Partial<HistoryEvent>) => describeEvent(event(changes)).title;
  expect(say({ tool_id: "uniprot", count: 1 })).toBe("Got 1 sequence");
  expect(say({ tool_id: "uniprot", is_facts: true })).toBe("Read about the matches");
  expect(say({ tool_id: "blast", count: 0 })).toBe("Found no similar protein");
  const failed = describeEvent(event({ status: "failed", error: "UniProt is busy." }));
  expect(failed).toEqual({
    title: "Lining up the sequences did not work",
    note: "UniProt is busy.",
  });
});

test("where to go from there", () => {
  expect(nextStep(event({})).label).toBe("Run again");
  expect(nextStep(event({ run_by: "ai" })).label).toBe("Open");
  expect(nextStep(event({ tool_id: "fasttree" })).label).toBe("Open");
  expect(nextStep(event({ status: "failed" })).label).toBe("Fix it");
});

test("days", () => {
  const at = (finished_at: string) => event({ finished_at });
  const events = [
    at("2026-12-26T10:00:00"),
    at("2026-12-26T00:01:00"),
    at("2026-12-25T23:59:00"),
    at("2026-12-01T12:00:00"),
  ];
  const days = groupByDay(events, new Date("2026-12-26T12:00:00"));
  expect(days.map(({ day, events: { length } }) => [day, length])).toEqual([
    ["Today", 2],
    ["Yesterday", 1],
    [expect.stringContaining("2026"), 1],
  ]);
});
