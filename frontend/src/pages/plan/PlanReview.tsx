import { useState } from "react";
import { Link, useNavigate } from "react-router";

import { inSentence } from "../../lib/alignment";
import { api, type Plan, type PlannedProtein } from "../../lib/api";
import { chooseSteps, MIN_PROTEINS, proteinLabels } from "../../lib/plan";
import { TOOL_NAMES } from "../../lib/tools";

/** The steps of a plan, with the proteins the user can still change. */
export function PlanReview({
  projectId,
  question,
  plan,
}: {
  projectId: string;
  question: string;
  plan: Plan;
}) {
  const navigate = useNavigate();
  const { task, proteins, missing, message, sequence } = plan;
  const labels = proteinLabels(proteins);
  const [chosen, setChosen] = useState(
    () => new Set(proteins.filter((protein) => protein.chosen).map(({ accession }) => accession)),
  );
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string>();
  const steps = chooseSteps(plan, chosen.size);
  const isSearch = task === "search";
  const enough = isSearch || chosen.size >= MIN_PROTEINS;

  function flip(accession: string) {
    const next = new Set(chosen);
    if (!next.delete(accession)) next.add(accession);
    setChosen(next);
  }

  async function approve() {
    setError(undefined);
    setSending(true);
    try {
      await api.approve(projectId, [...chosen]);
      await navigate(`/projects/${projectId}/running`);
    } catch (problem) {
      setError((problem as Error).message);
      setSending(false);
    }
  }

  return (
    <div className="flex flex-wrap items-start gap-7">
      <div className="flex min-w-0 flex-[999_1_560px] flex-col gap-3.5 max-[760px]:flex-[1_1_100%]">
        <p className="rounded-[14px] bg-ai-soft px-5.5 py-4 text-lg text-ai-text">{message}</p>
        <ol className="flex flex-col gap-3.5">
          {steps.map(({ tool, title, why }, i) => (
            <li
              key={title}
              className="panel glass flex flex-wrap items-center gap-x-5 gap-y-3.5 px-5.5 py-5"
            >
              <span
                aria-hidden="true"
                className="flex size-11 flex-none items-center justify-center rounded-full bg-ai-soft text-[19px] font-bold text-ai-ink"
              >
                {i + 1}
              </span>
              <div className="min-w-0 flex-[1_1_260px]">
                <h2 className="text-[19px] font-semibold">{title}</h2>
                <p className="text-mut">{why}</p>
                <p className="mt-1 text-[15px] font-semibold text-mut2">Tool: {TOOL_NAMES[tool]}</p>
              </div>
            </li>
          ))}
        </ol>
        {missing.length > 0 && (
          <p className="text-[15px] text-mut">Not found in UniProt: {missing.join(", ")}.</p>
        )}
      </div>

      <aside className="flex min-w-0 flex-[1_1_300px] flex-col gap-5">
        {isSearch ? (
          <SearchSubject protein={proteins[0]} sequence={sequence} />
        ) : (
          <fieldset className="panel glass min-w-0 p-6">
            <legend className="float-left mb-1 w-full font-display text-[21px] leading-tight font-semibold">
              What should we compare?
            </legend>
            <div className="clear-both flex flex-col gap-1">
              {proteins.map(({ accession }, i) => (
                <label key={accession} className="flex min-h-11 cursor-pointer items-center gap-3">
                  <input
                    type="checkbox"
                    checked={chosen.has(accession)}
                    // The others are compared with the first one.
                    disabled={i === 0}
                    onChange={() => flip(accession)}
                    className="size-5 flex-none accent-me"
                  />
                  <span className="min-w-0 flex-1">{labels[i]}</span>
                  <span className="font-mono text-[13px] text-mut">{accession}</span>
                </label>
              ))}
              <p className="text-[15px] text-mut">{labels[0]} is always included.</p>
            </div>
          </fieldset>
        )}
        <div className="flex flex-col gap-2.5">
          <p aria-live="polite" className="font-semibold">
            {!enough
              ? "Choose at least one more to compare."
              : isSearch
                ? `${steps.length} steps.`
                : `${chosen.size} proteins, ${steps.length} steps.`}
          </p>
          <button
            type="button"
            disabled={!enough || sending}
            onClick={approve}
            className="fill-me min-h-12 rounded-[10px] px-5.5 text-[17px] font-semibold disabled:cursor-not-allowed disabled:opacity-60"
          >
            {sending ? "Starting…" : "Approve and run"}
          </button>
          <Link to="/" state={{ question }} className="button-outline glass">
            Change my question
          </Link>
          {error && (
            <p role="alert" className="font-semibold text-bad">
              {error}
            </p>
          )}
        </div>
      </aside>
    </div>
  );
}

/** What a search looks for: a protein by name, or the sequence from the question. */
function SearchSubject({
  protein,
  sequence,
}: {
  protein: PlannedProtein | undefined;
  sequence: string | null;
}) {
  return (
    <section className="panel glass flex flex-col gap-2 p-6">
      <h2 className="font-display text-[21px] leading-tight font-semibold">What we search with</h2>
      {protein && (
        <p>
          {protein.protein} ({inSentence(protein.species)}),{" "}
          <span className="font-mono text-[13px] text-mut">{protein.accession}</span>
        </p>
      )}
      {sequence && (
        <>
          <p>Your sequence, {sequence.length} letters:</p>
          <p className="max-h-40 overflow-y-auto rounded-lg bg-field p-3 font-mono text-[13px] break-all">
            {sequence}
          </p>
        </>
      )}
    </section>
  );
}
