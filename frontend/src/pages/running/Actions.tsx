import { Link } from "react-router";

import type { Status } from "../../lib/api";

const BUTTON = "flex min-h-10 items-center rounded-lg px-4 text-[15px] font-semibold";
const MAIN = `${BUTTON} fill-me`;
const OUTLINE = `${BUTTON} glass border-[1.5px] border-me text-me`;

/** What the user can do next, depending on how the work is going. */
export function Actions({
  projectId,
  status,
  isSearch,
  onStop,
  onRetry,
}: {
  projectId: string;
  status: Status | null;
  isSearch: boolean;
  onStop: () => void;
  onRetry: () => void;
}) {
  switch (status) {
    case "queued":
    case "running":
      return (
        <div>
          <button type="button" className={OUTLINE} onClick={onStop}>
            Stop
          </button>
        </div>
      );
    case "done":
      return (
        <div>
          <Link to={`/projects/${projectId}`} className={`${MAIN} w-fit`}>
            See results
          </Link>
        </div>
      );
    case "failed":
    case "stopped":
      return (
        <div className="flex flex-wrap gap-x-3 gap-y-2">
          <button type="button" className={MAIN} onClick={onRetry}>
            Run again
          </button>
          <Link
            to={`/tools/${isSearch ? "similar" : "compare"}?project=${projectId}`}
            className={OUTLINE}
          >
            {isSearch ? "Change the sequence" : "Change the sequences"}
          </Link>
        </div>
      );
    case null:
      return null;
  }
}
