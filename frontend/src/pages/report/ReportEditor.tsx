import { useCallback, useRef, useState } from "react";
import { Link } from "react-router";

import { useAccount } from "../../lib/account";
import { api } from "../../lib/api";
import {
  type Draft,
  makeDocument,
  PART_NAMES,
  type PartId,
  type ReportChanges,
  writeByline,
} from "../../lib/report/document";
import { downloadWord, printReport } from "../../lib/report/download";
import { type SaveState, useAutosave } from "../../lib/useAutosave";
import { EditableText } from "./EditableText";
import { PartView } from "./PartView";

const UNCHANGED: ReportChanges = {
  title: null,
  byline: null,
  method: null,
  results: null,
  hidden: [],
};

const SAVE_MESSAGES: Record<SaveState, string> = {
  saved: "Your changes are saved.",
  saving: "Saving…",
  failed: "Your last change is not saved. Check your internet and change something again.",
};

export function ReportEditor({
  projectId,
  draft,
  savedChanges,
}: {
  projectId: string;
  draft: Draft;
  savedChanges: ReportChanges;
}) {
  const { account } = useAccount();
  const [changes, setChanges] = useState(savedChanges);
  const [error, setError] = useState<string>();
  const [making, setMaking] = useState(false);
  const tree = useRef<SVGSVGElement>(null);
  const save = useCallback(
    (newest: ReportChanges) => api.saveReport(projectId, newest),
    [projectId],
  );
  const { state, saveSoon } = useAutosave(save);
  // RequireAccount makes sure that someone is logged in.
  const report = makeDocument(draft, writeByline(account!), changes);

  function change(change: Partial<ReportChanges>) {
    const newest = { ...changes, ...change };
    setChanges(newest);
    saveSoon(newest);
  }

  function flip(id: PartId) {
    const { hidden } = changes;
    change({ hidden: hidden.includes(id) ? hidden.filter((one) => one !== id) : [...hidden, id] });
  }

  async function saveWord() {
    setError(undefined);
    setMaking(true);
    try {
      await downloadWord(report, tree.current);
    } catch (problem) {
      console.error(problem);
      setError("The Word file could not be made. Please try again, or save a PDF.");
    }
    setMaking(false);
  }

  return (
    <div className="flex flex-wrap items-start gap-7">
      <article
        aria-label="Report draft"
        className="report panel glass flex min-w-0 flex-[999_1_560px] flex-col gap-6 rounded-md! px-6 py-11 max-[760px]:flex-[1_1_100%] max-[760px]:p-4"
      >
        <div>
          <EditableText
            label="Title"
            value={report.title}
            onChange={(title) => change({ title })}
            className="font-display text-[29px] leading-tight font-bold"
          />
          <EditableText
            label="Name, roll number and course"
            value={report.byline}
            onChange={(byline) => change({ byline })}
            className="text-mut"
          />
        </div>
        {report.parts.map((part) => (
          <PartView
            key={part.id}
            part={part}
            treeRef={tree}
            onChange={(text) => change({ [part.id]: text })}
          />
        ))}
      </article>

      <aside className="flex min-w-0 flex-[1_1_270px] flex-col gap-5 print:hidden">
        <fieldset className="panel glass min-w-0 p-6">
          <legend className="float-left mb-1 w-full font-display text-[21px] leading-tight font-semibold">
            Include in report
          </legend>
          <div className="clear-both flex flex-col">
            {draft.parts.map(({ id }) => (
              <label key={id} className="flex min-h-11 cursor-pointer items-center gap-3">
                <input
                  type="checkbox"
                  checked={!changes.hidden.includes(id)}
                  onChange={() => flip(id)}
                  className="size-5 accent-me"
                />
                {PART_NAMES[id]}
              </label>
            ))}
          </div>
        </fieldset>
        <div className="flex flex-col gap-2.5">
          <button
            type="button"
            onClick={saveWord}
            disabled={making}
            className="fill-me min-h-12 rounded-[10px] px-5.5 text-[17px] font-semibold disabled:cursor-wait disabled:opacity-70"
          >
            {making ? "Making the file…" : "Download as Word"}
          </button>
          <button
            type="button"
            onClick={() => printReport(report.title)}
            className="button-outline glass"
          >
            Print or save as PDF
          </button>
          <Link to={`/projects/${projectId}`} className="button-outline glass">
            Back to results
          </Link>
          {error && (
            <p role="alert" className="font-semibold text-bad">
              {error}
            </p>
          )}
          <p
            role="status"
            className={`text-[15px] ${state === "failed" ? "font-semibold text-bad" : "text-mut"}`}
          >
            {SAVE_MESSAGES[state]}
          </p>
          <button
            type="button"
            onClick={() => change(UNCHANGED)}
            className="min-h-11 self-start font-semibold text-me"
          >
            Go back to the first draft
          </button>
        </div>
      </aside>
    </div>
  );
}
