import { useEffect, useState } from "react";
import { Navigate, useParams } from "react-router";

import { Body, Hero } from "../../components/Hero";
import { api, type Results } from "../../lib/api";
import type { Draft, ReportChanges } from "../../lib/report/document";
import { writeComparisonReport } from "../../lib/report/comparisonReport";
import { writeSearchReport } from "../../lib/report/searchReport";
import { makeComparison } from "../results/comparison";
import { ReportEditor } from "./ReportEditor";

export function ReportPage() {
  const { projectId = "" } = useParams();
  const [loaded, setLoaded] = useState<{ results: Results; changes: ReportChanges }>();
  const [error, setError] = useState<string>();

  useEffect(() => {
    let current = true;
    Promise.all([api.results(projectId), api.report(projectId)]).then(
      ([results, changes]) => current && setLoaded({ results, changes }),
      (problem: Error) => current && setError(problem.message),
    );
    return () => {
      current = false;
    };
  }, [projectId]);

  const draft = loaded && writeDraft(loaded.results);
  // Without results there is nothing to write about yet.
  if (draft === null) return <Navigate to={`/projects/${projectId}`} replace />;

  return (
    <>
      <div className="print:hidden">
        <Hero
          crumbs={[
            { label: "Home", to: "/" },
            { label: "My projects", to: "/projects" },
            { label: loaded?.results.project.title ?? "Project", to: `/projects/${projectId}` },
            { label: "Report" },
          ]}
          title="Your report draft"
          intro="Click any paragraph to edit it. Read it through and put it in your own words before you submit."
          vivid
        />
      </div>
      <Body>
        {error && (
          <p role="alert" className="text-lg font-semibold text-bad">
            {error}
          </p>
        )}
        {draft && <ReportEditor projectId={projectId} draft={draft} savedChanges={loaded.changes} />}
      </Body>
    </>
  );
}

function writeDraft({ project, alignment, tree, matches }: Results): Draft | null {
  if (matches) return writeSearchReport(project.title, matches.result);
  if (!alignment) return null;
  return writeComparisonReport(project.title, makeComparison(alignment), alignment, tree);
}
