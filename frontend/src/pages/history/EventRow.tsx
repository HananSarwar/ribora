import { Link } from "react-router";

import type { HistoryEvent } from "../../lib/api";
import { describeEvent, nextStep } from "../../lib/history";

export function EventRow({ event }: { event: HistoryEvent }) {
  const { title, note } = describeEvent(event);
  const { label, to } = nextStep(event);
  const isAi = event.run_by === "ai";
  return (
    <li className="panel glass flex flex-wrap items-center gap-x-5 gap-y-2.5 px-5 py-4">
      <time dateTime={event.finished_at} className="w-19 flex-none text-[15px] text-mut tabular-nums">
        {new Date(event.finished_at).toLocaleTimeString(undefined, { timeStyle: "short" })}
      </time>
      <span
        className={`min-w-13 flex-none rounded-[14px] px-2.5 py-1 text-center text-[15px] font-semibold ${isAi ? "bg-ai-soft text-ai-ink" : "bg-same-spot"}`}
      >
        {isAi ? "AI" : "Me"}
      </span>
      <div className="min-w-0 flex-[1_1_300px] [overflow-wrap:anywhere]">
        <strong className="block text-lg font-semibold">{title}</strong>
        <span className={`line-clamp-3 ${event.status === "failed" ? "text-bad" : "text-mut"}`}>
          {note}
        </span>
      </div>
      <span className="min-w-0 flex-[0_1_170px] text-[15px] text-mut [overflow-wrap:anywhere]">
        {event.project_title}
      </span>
      <Link
        to={to}
        aria-label={`${label}: ${title}, ${event.project_title}`}
        className="button-outline min-h-11! w-32 px-3!"
      >
        {label}
      </Link>
    </li>
  );
}
