import { useEffect, useState } from "react";
import { Link, Navigate, useParams } from "react-router";

import { Body, Hero } from "../../components/Hero";
import { StepView } from "../../components/StepView";
import { inSentence, labels, regions, size } from "../../lib/alignment";
import { api, type Results, type Row } from "../../lib/api";
import { isFinished } from "../../lib/progress";
import { TOOL_NAMES } from "../../lib/tools";
import { MatchesView } from "../matches/MatchesView";
import { FamilyTree } from "./FamilyTree";
import { LinedUp } from "./LinedUp";
import { Sequences } from "./Sequences";
import { Similar } from "./Similar";
import { type Comparison, type StepId, stepTexts } from "./texts";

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

  const hasResults = Boolean(results?.alignment ?? results?.matches);
  // Nothing to see yet, or a problem that the Running screen explains.
  if (results?.status && (!isFinished(results.status) || !hasResults)) {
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
        {hasResults && (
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
        {results && !hasResults && (
          <p className="text-lg">This project has no results yet.</p>
        )}
        {results?.alignment && <Steps results={results} learning={learning} />}
        {results?.matches && (
          <MatchesView
            projectId={projectId}
            matches={results.matches.result}
            blastVersion={results.matches.result.searched_with}
            learning={learning}
          />
        )}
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

  return (
    <StepView steps={steps} step={step} onStep={setStep} texts={stepTexts(step, comparison)} learning={learning}>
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
    </StepView>
  );
}
