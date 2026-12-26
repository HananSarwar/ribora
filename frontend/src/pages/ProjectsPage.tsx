import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router";

import { Body, Hero } from "../components/Hero";
import { api, type Project } from "../lib/api";

const PER_PAGE = 20;

/** A simple list, until the designed Projects screen is built. */
export function ProjectsPage() {
  const [projects, setProjects] = useState<Project[]>();
  const [hasMore, setHasMore] = useState(false);
  const [error, setError] = useState<string>();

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

  return (
    <>
      <Hero crumbs={[{ label: "Home", to: "/" }, { label: "My projects" }]} title="My projects" />
      <Body>
        {projects?.length === 0 && (
          <p className="text-lg">You have no projects yet. Ask a question to start one.</p>
        )}
        <ul className="flex flex-col gap-3">
          {projects?.map(({ id, title, created_at }) => (
            <li key={id}>
              <Link
                to={`/projects/${id}`}
                className="panel glass flex flex-wrap items-center justify-between gap-x-6 gap-y-1 px-5 py-4"
              >
                <strong className="text-lg font-semibold">{title}</strong>
                <span className="text-mut">{new Date(created_at).toLocaleString()}</span>
              </Link>
            </li>
          ))}
        </ul>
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
    </>
  );
}
