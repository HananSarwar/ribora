import { useCallback, useState } from "react";
import { Navigate, useParams } from "react-router";

import { Body, Breadcrumb, HeroBackground } from "../../components/Hero";
import { api } from "../../lib/api";
import { heading, nextWait, share } from "../../lib/progress";
import { usePolling } from "../../lib/usePolling";
import { Actions } from "./Actions";
import { Ribosome } from "./Ribosome";
import { StepList } from "./StepList";

export function RunningPage() {
  const { projectId = "" } = useParams();
  const ask = useCallback(() => api.progress(projectId), [projectId]);
  const { value: progress, error, offline, askAgain } = usePolling(ask, nextWait);
  const [actionError, setActionError] = useState<string>();

  async function change(action: (projectId: string) => Promise<void>) {
    setActionError(undefined);
    try {
      await action(projectId);
      askAgain();
    } catch (problem) {
      setActionError((problem as Error).message);
    }
  }

  if (progress?.planning) return <Navigate to={`/projects/${projectId}/plan`} replace />;

  const done = progress ? share(progress) : 0;
  const percent = Math.round(100 * done);
  const problem = actionError ?? error ?? progress?.steps.find((step) => step.error)?.error;
  return (
    <>
      <div className="relative overflow-hidden">
        <HeroBackground />
        <div className="enter relative mx-auto flex min-h-[clamp(350px,calc(100vh-73px),640px)] max-w-300 flex-col gap-1.5 px-10 pt-2 pb-17 max-[760px]:px-5">
          <Breadcrumb
            crumbs={[
              { label: "Home", to: "/" },
              { label: "My projects", to: "/projects" },
              { label: progress?.project.title ?? "Project" },
              { label: "Running" },
            ]}
          />
          <div className="flex flex-1 flex-wrap items-center gap-x-12 gap-y-4">
            <div className="flex max-w-110 min-w-0 flex-[1_1_400px] flex-col gap-4.5 max-[760px]:flex-[1_1_100%]">
              <h1
                aria-live="polite"
                className="font-display text-4xl leading-[1.12] font-bold tracking-[-0.01em]"
              >
                {heading(progress, offline, error)}
              </h1>
              {offline && (
                <p
                  role="status"
                  className="rounded-[10px] bg-lrn-soft px-3.5 py-2 font-semibold text-lrn-ink"
                >
                  No connection. We continue when it is back.
                </p>
              )}
              {progress && progress.ahead > 0 && !offline && (
                <p role="status" className="text-mut2">
                  {progress.ahead === 1 ? "1 other is" : `${progress.ahead} others are`} ahead of
                  you. You can close this page and come back later.
                </p>
              )}
              {progress && progress.steps.length > 0 && (
                <>
                  <div
                    role="progressbar"
                    aria-label="Progress"
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={percent}
                    className="h-2 overflow-hidden rounded-md bg-(--track)"
                  >
                    <div
                      className="rainbow h-full rounded-md transition-[width] duration-500"
                      style={{ width: `${Math.max(3, percent)}%` }}
                    />
                  </div>
                  <StepList steps={progress.steps} />
                </>
              )}
              {problem && (
                <p role="alert" className="font-semibold text-bad">
                  {problem}
                </p>
              )}
              {progress && (
                <Actions
                  projectId={projectId}
                  status={progress.status}
                  isSearch={progress.steps.some((step) => step.tool_id === "blast")}
                  onStop={() => change(api.stop)}
                  onRetry={() => change(api.retry)}
                />
              )}
            </div>
            <div className="relative min-h-57.5 min-w-0 flex-[1_1_420px] self-stretch max-[900px]:min-h-85 max-[760px]:flex-[1_1_100%]">
              <div aria-hidden="true" className="halo" />
              <Ribosome progress={done} running={progress?.status === "running" && !offline} />
            </div>
          </div>
        </div>
      </div>
      <Body>
        <p className="rounded-xl bg-lrn-soft px-5 py-3.5 text-lrn-ink">
          A ribosome reads RNA and joins amino acids into a protein.
        </p>
      </Body>
    </>
  );
}
