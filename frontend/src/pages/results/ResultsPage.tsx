import { useEffect, useState } from "react";
import { Link, Navigate, useParams } from "react-router";

import { Body, Hero } from "../../components/Hero";
import { inSentence, labels, regions, size } from "../../lib/alignment";
import { api, type Results, type Row } from "../../lib/api";
import { isFinished } from "../../lib/progress";
import { TOOL_NAMES } from "../../lib/tools";
import { FamilyTree } from "./FamilyTree";
import { LinedUp } from "./LinedUp";
import { Sequences } from "./Sequences";
import { Similar } from "./Similar";
import { type Comparison, type Lang, type StepId, stepTexts } from "./texts";

function source(rows: Row[]): string {
  if (rows.every((row) => row.accession)) return "UniProt";
  return rows.some((row) => row.accession) ? "UniProt and your own" : "Your own";
}

export function ResultsPage() {
  const { projectId = "" } = useParams();
  const [results, setResults] = useState<Results>();
  const [error, setError] = useState<string>();
  const [learning, setLearning] = useState(true);

  useEffect(() => {
    let current = true;
    api.results(projectId).then(
      (loaded) => current && setResults(loaded),
      (problem: Error) => current && setError(problem.message),
    );
    return () => {
      current = false;
    };
  }, [projectId]);

  // Nothing to see yet, or a problem that the Running screen explains.
  if (results?.status && (!isFinished(results.status) || !results.alignment)) {
    return <Navigate to={`/projects/${projectId}/running`} replace />;
  }

  const title = results?.project.title ?? (error ? "Results" : "Loading…");
  return (
    <>
      <Hero
        crumbs={[
          { label: "Home", to: "/" },
          { label: "My projects", to: "/projects" },
          { label: title },
        ]}
        title={title}
      >
        {results?.alignment && (
          <div className="flex flex-wrap items-center gap-2 min-[1240px]:-mr-8">
            <button
              type="button"
              role="switch"
              aria-checked={learning}
              onClick={() => setLearning(!learning)}
              className="fill-solid flex min-h-9.5 items-center gap-2.25 rounded-lg px-3 text-[15px] font-semibold"
            >
              Learning mode
              <span
                aria-hidden="true"
                className={`flex h-5 w-9 items-center rounded-full p-0.75 ${learning ? "justify-end bg-me" : "bg-fline"}`}
              >
                <span className="size-3.5 rounded-full bg-(--knob)" />
              </span>
            </button>
            <Link
              to={`/projects/${projectId}/report`}
              className="fill-me flex min-h-9.5 items-center rounded-lg px-3.5 text-[15px] font-semibold"
            >
              Write my report
            </Link>
          </div>
        )}
      </Hero>
      <Body>
        {error && (
          <p role="alert" className="text-lg font-semibold text-bad">
            {error}
          </p>
        )}
        {results && !results.alignment && (
          <p className="text-lg">This project has no results yet.</p>
        )}
        {results?.alignment && <Steps results={results} learning={learning} />}
      </Body>
    </>
  );
}

function Steps({ results, learning }: { results: Results; learning: boolean }) {
  const { project, alignment, tree } = results;
  const rows = alignment!.result.rows;
  const reference = rows[0]!;
  const parts = regions(reference);
  const names = labels(rows);
  const comparison: Comparison = {
    rows,
    names,
    // A name the user typed stays as it is.
    reference: reference.species ? inSentence(names[0]!) : names[0]!,
    thing: (alignment!.settings.kind ?? "protein") === "protein" ? "protein" : "sequence",
    aligner: TOOL_NAMES[alignment!.tool_id],
    regions: parts,
    total: size(parts),
  };

  const steps: { id: StepId; name: string; tool: string }[] = [
    { id: "sequences", name: "Sequences", tool: source(rows) },
    { id: "similar", name: `Similar ${comparison.thing}s`, tool: "Counted by Ribora" },
    { id: "linedUp", name: "Lined up", tool: `${comparison.aligner} ${alignment!.tool_version ?? ""}` },
  ];
  if (tree) steps.push({ id: "tree", name: "Family tree", tool: `FastTree ${tree.tool_version ?? ""}` });

  const [step, setStep] = useState<StepId>(steps.at(-1)!.id);
  const [lang, setLang] = useState<Lang>("en");
  const { explain, why } = stepTexts(step, comparison);

  return (
    <div className="flex flex-wrap items-start gap-7">
      <div role="group" aria-label="Steps" className="flex flex-[1_1_240px] flex-col gap-2">
        {steps.map(({ id, name, tool }) => (
          <button
            key={id}
            type="button"
            aria-pressed={id === step}
            onClick={() => setStep(id)}
            className={`flex min-h-16 items-center gap-3 rounded-xl border px-4 py-2.5 text-left leading-[1.35] ${id === step ? "fill-me border-me" : "glass border-line"}`}
          >
            <svg
              aria-hidden="true"
              className="flex-none"
              width="22"
              height="22"
              viewBox="0 0 22 22"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <circle cx="11" cy="11" r="9" />
              <path d="m7 11.5 3 3 5-6" />
            </svg>
            <span>
              <strong className="block font-semibold">{name}</strong>
              <span className="text-[15px]">{tool}</span>
            </span>
          </button>
        ))}
      </div>

      <div className="flex min-w-0 flex-[999_1_560px] flex-col gap-5 max-[760px]:flex-[1_1_100%]">
        <section className="panel glass flex flex-col gap-5 p-6 max-[760px]:p-4">
          <div key={step} className="swap flex flex-col gap-4.5">
            {step === "sequences" && <Sequences comparison={comparison} />}
            {step === "similar" && <Similar comparison={comparison} />}
            {step === "linedUp" && <LinedUp comparison={comparison} />}
            {step === "tree" && tree && (
              <FamilyTree comparison={comparison} newick={tree.result.newick} />
            )}
          </div>
          <div className="flex flex-wrap gap-3">
            <Link to={`/tools/compare?project=${project.id}`} className="button-outline glass">
              Do this step myself
            </Link>
            <Link to={`/projects/${project.id}/compare`} className="button-outline glass">
              Compare AI with my run
            </Link>
          </div>
        </section>

        <section className="flex flex-col gap-2.5 rounded-[14px] bg-ai-soft px-6 py-5.5">
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <h2 className="font-display text-[21px] leading-tight font-semibold text-ai-ink">
              What does this mean?
            </h2>
            <div
              role="group"
              aria-label="Language"
              className="flex overflow-hidden rounded-[10px] border border-ai"
            >
              {(["en", "ur"] as const).map((option) => (
                <button
                  key={option}
                  type="button"
                  aria-pressed={option === lang}
                  onClick={() => setLang(option)}
                  className={`min-h-11 px-4 text-[15px] font-semibold -outline-offset-3 ${option === lang ? "bg-ai-fill text-on-ai" : "glass text-ai-ink"}`}
                >
                  {option === "en" ? "English" : "Roman Urdu"}
                </button>
              ))}
            </div>
          </div>
          <p
            key={step + lang}
            aria-live="polite"
            className="swap max-w-[66ch] text-lg text-ai-text"
          >
            {explain[lang]}
          </p>
        </section>

        {learning && (
          <section className="flex flex-col gap-2 rounded-[14px] bg-lrn-soft px-6 py-5.5">
            <h2 className="font-display text-[21px] leading-tight font-semibold text-lrn-ink">
              Why this tool?
            </h2>
            <p className="max-w-[66ch] text-[17px] text-lrn-text">{why}</p>
            <Link
              to="/learn"
              className="flex min-h-11 items-center self-start font-semibold text-lrn-ink"
            >
              Learn this step by step
            </Link>
          </section>
        )}
      </div>
    </div>
  );
}
