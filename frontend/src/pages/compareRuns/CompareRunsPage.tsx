import { useEffect, useState } from "react";
import { Link, useParams } from "react-router";

import { Body, Hero } from "../../components/Hero";
import { api, type Results } from "../../lib/api";
import { isFinished } from "../../lib/progress";
import { ComparedRuns } from "./ComparedRuns";
import { type FinishedRun, nameRuns } from "./finishedRun";
import { compareRuns } from "./runs";
import { explainDifferences, writeTitle } from "./texts";

type LoadedRuns = {
  first: Results;
  /** Null until the user has done the task too. */
  own: Results | null;
};

/** The address can name either of the two runs. */
async function loadRuns(projectId: string): Promise<LoadedRuns> {
  const results = await api.results(projectId);
  if (results.repeats_id) return { first: await api.results(results.repeats_id), own: results };
  const own = results.repeated_by_id ? await api.results(results.repeated_by_id) : null;
  return { first: results, own };
}

/** What the AI found, next to what the user found with the same task. */
export function CompareRunsPage() {
  const { projectId = "" } = useParams();
  const [runs, setRuns] = useState<LoadedRuns>();
  const [error, setError] = useState<string>();

  useEffect(() => {
    let current = true;
    loadRuns(projectId).then(
      (loaded) => current && setRuns(loaded),
      (problem: Error) => current && setError(problem.message),
    );
    return () => {
      current = false;
    };
  }, [projectId]);

  const first = runs && finish(runs.first);
  const own = runs?.own && finish(runs.own);
  const isByAi = runs?.first.made_by === "ai";
  const names = nameRuns(isByAi);
  const pageName = isByAi ? "Compare AI with my run" : "Compare my runs";
  const comparison =
    first && own ? compareRuns(first.alignment.result.rows, own.alignment.result.rows) : null;
  const toolsDiffer = first?.alignment.tool_id !== own?.alignment.tool_id;

  let title = pageName;
  let intro: string | undefined;
  if (comparison) {
    title = writeTitle(comparison, { first: names.first, own: "Your run" });
    intro = explainDifferences(comparison, names, toolsDiffer);
  }

  return (
    <>
      <Hero
        crumbs={[
          { label: "Home", to: "/" },
          { label: "My projects", to: "/projects" },
          ...(runs
            ? [{ label: runs.first.project.title, to: `/projects/${runs.first.project.id}` }]
            : []),
          { label: pageName },
        ]}
        title={title}
        intro={intro}
        vivid
      />
      <Body>
        {error && (
          <p role="alert" className="text-lg font-semibold text-bad">
            {error}
          </p>
        )}
        {comparison && first && own && (
          <ComparedRuns comparison={comparison} first={first} own={own} names={names} />
        )}
        {runs && !comparison && <NothingToCompare runs={runs} isDone={Boolean(first && own)} />}
      </Body>
    </>
  );
}

function finish({ project, alignment }: Results): FinishedRun | null {
  return alignment && { project, alignment };
}

/** Says what is missing, and leads there. */
function NothingToCompare({
  runs: { first, own },
  isDone,
}: {
  runs: LoadedRuns;
  /** Both runs have results, but not about the same thing. */
  isDone: boolean;
}) {
  const doItMyself = `/tools/compare?project=${first.project.id}`;
  if (!first.alignment) {
    return (
      <Missing
        text="Only finished comparisons of sequences can be compared with your own run."
        to={`/projects/${first.project.id}`}
        action="Go to the project"
      />
    );
  }
  if (isDone) {
    return (
      <Missing
        text="Your run does not have the first sequence of the other run. Every match is counted from that one, so keep it in your list."
        to={doItMyself}
        action="Do it again"
      />
    );
  }
  if (own) {
    const isOver = own.status !== null && isFinished(own.status);
    return (
      <Missing
        text={isOver ? "Your run did not finish." : "Your run is not finished yet."}
        to={`/projects/${own.project.id}/running`}
        action="See your run"
      />
    );
  }
  return (
    <Missing
      text="You have not done this task yourself yet. Do it with the same sequences, or add your own, and then come back to compare."
      to={doItMyself}
      action="Do it myself"
    />
  );
}

function Missing({ text, to, action }: { text: string; to: string; action: string }) {
  return (
    <div className="panel glass flex flex-col items-start gap-4 p-6 max-[760px]:p-4">
      <p className="max-w-[66ch] text-lg">{text}</p>
      <Link
        to={to}
        className="fill-me flex min-h-12 items-center rounded-[10px] px-5.5 text-[17px] font-semibold"
      >
        {action}
      </Link>
    </div>
  );
}
