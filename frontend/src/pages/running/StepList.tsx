import type { StepProgress, StepStatus, ToolId } from "../../lib/api";
import { TOOL_NAMES } from "../../lib/tools";

const STEP_NAMES: Record<ToolId, string> = {
  uniprot: "Get sequences",
  blast: "Find matches",
  clustalo: "Align",
  mafft: "Align",
  fasttree: "Draw tree",
};

// The circle has a circumference of 62.8.
const LOOKS: Record<StepStatus, { label: string; colour: string; dashes: string; sign: string }> = {
  queued: { label: "waiting", colour: "var(--mut)", dashes: "2 4.28", sign: "M12 12h.01" },
  running: { label: "running", colour: "var(--ai)", dashes: "31 63", sign: "M12 12h.01" },
  done: { label: "done", colour: "var(--me)", dashes: "63 0", sign: "M7.5 12.5l3 3 6-6.5" },
  failed: { label: "failed", colour: "var(--bad)", dashes: "63 0", sign: "M9 9l6 6M15 9l-6 6" },
};

/** UniProt comes first to get sequences, and last to tell about the matches of a search. */
function nameStep({ tool_id }: StepProgress, position: number): string {
  return tool_id === "uniprot" && position > 0 ? "Read the facts" : STEP_NAMES[tool_id];
}

export function StepList({ steps }: { steps: StepProgress[] }) {
  return (
    <ol className="panel glass rounded-xl px-4.5 py-1">
      {steps.map((step, position) => {
        const { tool_id, status } = step;
        const { label, colour, dashes, sign } = LOOKS[status];
        return (
          <li
            key={position}
            className="flex min-h-11 items-center gap-3.5 border-line not-first:border-t"
          >
            <svg
              aria-hidden="true"
              width="22"
              height="22"
              viewBox="0 0 24 24"
              fill="none"
              stroke={colour}
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeLinejoin="round"
              className={`flex-none ${status === "running" ? "spin" : ""}`}
            >
              <circle
                cx="12"
                cy="12"
                r="10"
                strokeDasharray={dashes}
                transform="rotate(-90 12 12)"
              />
              <path d={sign} />
            </svg>
            <span
              className={`min-w-0 flex-1 font-semibold ${status === "queued" ? "text-mut" : ""}`}
            >
              {nameStep(step, position)}
              <span className="sr-only">, {label}</span>
            </span>
            <span className="text-[15px] text-mut">{TOOL_NAMES[tool_id]}</span>
          </li>
        );
      })}
    </ol>
  );
}
