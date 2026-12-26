import { useCallback, useState } from "react";
import { Link, Navigate, useParams } from "react-router";

import { Body, Hero } from "../../components/Hero";
import { api } from "../../lib/api";
import { isFinished, nextWait } from "../../lib/progress";
import { usePolling } from "../../lib/usePolling";
import { PlanReview } from "./PlanReview";

export function PlanPage() {
  const { projectId = "" } = useParams();
  const ask = useCallback(() => api.plan(projectId), [projectId]);
  const { value, error, offline, askAgain } = usePolling(ask, nextWait);
  const [retryError, setRetryError] = useState<string>();

  // Already approved.
  if (value?.plan && value.status !== "draft") {
    return <Navigate to={`/projects/${projectId}`} replace />;
  }

  async function retry() {
    setRetryError(undefined);
    try {
      await api.retry(projectId);
      askAgain();
    } catch (problem) {
      setRetryError((problem as Error).message);
    }
  }

  const canRun = value?.plan != null && value.plan.task !== "cannot";
  const waiting = !error && (!value || !isFinished(value.status));
  const problem = error ?? value?.error ?? retryError;
  const title = waiting
    ? "Making a plan…"
    : canRun
      ? "Here is the plan. Is it right?"
      : value?.plan
        ? "Let us try another question"
        : "We could not make a plan";
  return (
    <>
      <Hero
        crumbs={[
          { label: "Home", to: "/" },
          { label: "My projects", to: "/projects" },
          { label: "Check the plan" },
        ]}
        title={title}
        intro={value && `You asked: ${value.question}`}
        vivid
      />
      <Body>
        {waiting && (
          <div role="status" className="panel glass flex items-center gap-4 p-6 text-lg">
            <span aria-hidden="true" className="spin waiting-ring" />
            {offline
              ? "No connection. We continue when it is back."
              : value && value.ahead > 0
                ? `${value.ahead} ${value.ahead === 1 ? "question is" : "questions are"} ahead of yours.`
                : "The AI chooses the proteins and tools. This takes a few seconds."}
          </div>
        )}
        {value?.plan && canRun && (
          <PlanReview projectId={projectId} question={value.question} plan={value.plan} />
        )}
        {value?.plan && !canRun && (
          <p className="max-w-[66ch] rounded-[14px] bg-ai-soft px-6 py-5.5 text-lg text-ai-text">
            {value.plan.message}
          </p>
        )}
        {problem && (
          <p role="alert" className="text-lg font-semibold text-bad">
            {problem}
          </p>
        )}
        {!waiting && !canRun && (
          <div className="flex flex-wrap gap-3">
            {value?.status === "failed" && (
              <button
                type="button"
                onClick={retry}
                className="fill-me min-h-12 rounded-[10px] px-5.5 text-[17px] font-semibold"
              >
                Try again
              </button>
            )}
            <Link to="/" state={{ question: value?.question }} className="button-outline glass">
              Change my question
            </Link>
            <Link to="/tools/compare" className="button-outline glass">
              Compare sequences myself
            </Link>
          </div>
        )}
      </Body>
    </>
  );
}
