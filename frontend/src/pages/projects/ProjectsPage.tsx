import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router";

import { Body, Hero } from "../../components/Hero";
import { api, type ProjectSummary } from "../../lib/api";
import { DeleteDialog } from "./DeleteDialog";
import { ProjectTable } from "./ProjectTable";
import { RenameDialog } from "./RenameDialog";

const PER_PAGE = 20;

type Change = { kind: "rename" | "delete"; project: ProjectSummary };

export function ProjectsPage() {
  const [projects, setProjects] = useState<ProjectSummary[]>();
  const [hasMore, setHasMore] = useState(false);
  const [error, setError] = useState<string>();
  const [change, setChange] = useState<Change>();

  const loadMore = useCallback(async (after?: string) => {
    setError(undefined);
    try {
      const page = await api.projects({ limit: PER_PAGE, after });
      setProjects((shown = []) => (after ? [...shown, ...page] : page));
      setHasMore(page.length === PER_PAGE);
    } catch (problem) {
      setError((problem as Error).message);
    }
  }, []);

  useEffect(() => {
    void loadMore();
  }, [loadMore]);

  const close = () => setChange(undefined);
  return (
    <>
      <Hero
        crumbs={[{ label: "Home", to: "/" }, { label: "My projects" }]}
        title="My projects"
        intro="Each assignment keeps its own files, results and report, so you can close the page and come back later."
        vivid
      />
      <Body>
        {projects?.length === 0 && (
          <div className="panel glass flex flex-col items-start gap-4 p-6">
            <p className="text-lg">You have no projects yet. Every question starts one.</p>
            <Link
              to="/"
              className="fill-me flex min-h-12 items-center rounded-[10px] px-5.5 text-[17px] font-semibold"
            >
              Ask a question
            </Link>
          </div>
        )}
        {projects && projects.length > 0 && (
          <ProjectTable
            projects={projects}
            onRename={(project) => setChange({ kind: "rename", project })}
            onDelete={(project) => setChange({ kind: "delete", project })}
          />
        )}
        {error && (
          <p role="alert" className="font-semibold text-bad">
            {error}
          </p>
        )}
        {hasMore && (
          <button
            type="button"
            onClick={() => loadMore(projects!.at(-1)!.id)}
            className="button-outline glass self-start"
          >
            Show more
          </button>
        )}
      </Body>
      {change?.kind === "rename" && (
        <RenameDialog
          project={change.project}
          onClose={close}
          onRenamed={({ id, title }) =>
            setProjects((shown) => shown?.map((one) => (one.id === id ? { ...one, title } : one)))
          }
        />
      )}
      {change?.kind === "delete" && (
        <DeleteDialog
          project={change.project}
          onClose={close}
          onDeleted={() =>
            setProjects((shown) => shown?.filter((one) => one.id !== change.project.id))
          }
        />
      )}
    </>
  );
}
