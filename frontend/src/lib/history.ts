import { type HistoryEvent, isAligner } from "./api";
import { TOOL_NAMES } from "./tools";

const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? "" : "s"}`;

/** What a step did, or tried to do. */
export function describeEvent(event: HistoryEvent): { title: string; note: string } {
  const { status, error } = event;
  if (status === "failed") return { title: `${attempt(event)} did not work`, note: error ?? "" };
  return { title: success(event), note: note(event) };
}

function success({ tool_id, is_facts, count }: HistoryEvent): string {
  switch (tool_id) {
    case "planner":
      return "Made a plan";
    case "uniprot":
      return is_facts ? "Read about the matches" : `Got ${plural(count ?? 0, "sequence")}`;
    case "blast":
      return count ? `Found ${plural(count, "similar protein")}` : "Found no similar protein";
    case "clustalo":
    case "mafft":
      return `Lined up ${plural(count ?? 0, "sequence")}`;
    case "fasttree":
      return "Drew the family tree";
  }
}

function attempt({ tool_id, is_facts }: HistoryEvent): string {
  switch (tool_id) {
    case "planner":
      return "Making a plan";
    case "uniprot":
      return is_facts ? "Reading about the matches" : "Getting the sequences";
    case "blast":
      return "Finding similar proteins";
    case "clustalo":
    case "mafft":
      return "Lining up the sequences";
    case "fasttree":
      return "Drawing the family tree";
  }
}

function note({ tool_id, tool_version, question, order }: HistoryEvent): string {
  if (tool_id === "planner") return `You asked: ${question}`;
  const tool = tool_version ? `${TOOL_NAMES[tool_id]} ${tool_version}` : TOOL_NAMES[tool_id];
  if (!isAligner(tool_id)) return `${tool}.`;
  return `${tool}. ${order === "similar" ? "Most similar first." : "Normal settings."}`;
}

export function nextStep(event: HistoryEvent): { label: string; to: string } {
  const project = `/projects/${event.project_id}`;
  if (event.status === "failed") return { label: "Fix it", to: project };
  if (event.run_by === "user" && isAligner(event.tool_id)) {
    return { label: "Run again", to: `/tools/compare?project=${event.project_id}` };
  }
  return { label: "Open", to: project };
}

/** Events of one day together, in the order they came. `now` decides what "Today" is. */
export function groupByDay(
  events: HistoryEvent[],
  now: Date,
): { day: string; events: HistoryEvent[] }[] {
  const days: { day: string; events: HistoryEvent[] }[] = [];
  for (const event of events) {
    const day = nameDay(new Date(event.finished_at), now);
    if (days.at(-1)?.day !== day) days.push({ day, events: [] });
    days.at(-1)!.events.push(event);
  }
  return days;
}

function nameDay(date: Date, now: Date): string {
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (date.toDateString() === now.toDateString()) return "Today";
  if (date.toDateString() === yesterday.toDateString()) return "Yesterday";
  return date.toLocaleDateString(undefined, { dateStyle: "long" });
}
