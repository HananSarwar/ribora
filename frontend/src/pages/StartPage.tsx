import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router";

import { Body, Hero } from "../components/Hero";
import { api, type Project, PROJECTS_PER_PAGE } from "../lib/api";

// Human, chimpanzee, pig, cow and mouse insulin.
const INSULIN = ["P01308", "P30410", "P01315", "P01317", "P01326"];

/** A simple way in until the designed Home screen is built. */
export function StartPage() {
  const navigate = useNavigate();
  const [projects, setProjects] = useState<Project[]>([]);
  const [hasMore, setHasMore] = useState(false);
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState<string>();

  const loadMore = useCallback(async (after?: string) => {
    try {
      const page = await api.projects(after);
      setProjects((shown) => (after ? [...shown, ...page] : page));
      setHasMore(page.length === PROJECTS_PER_PAGE);
    } catch (problem) {
      setError((problem as Error).message);
    }
  }, []);

  useEffect(() => {
    void loadMore();
  }, [loadMore]);

  async function runInsulin() {
    setError(undefined);
    setStarting(true);
    try {
      const items = INSULIN.map((accession) => ({ accession }));
      const project = await api.compare({ items, title: "Insulin in mammals" });
      await navigate(`/projects/${project.id}/running`);
    } catch (problem) {
      setError((problem as Error).message);
      setStarting(false);
    }
  }

  return (
    <>
      <Hero crumbs={[{ label: "Home" }]} title="Compare insulin in mammals" />
      <Body>
        <section className="flex flex-col items-start gap-3">
          <p className="max-w-[56ch] text-lg text-mut2">
            Gets the insulin of five mammals from UniProt, lines it up and draws a family tree.
          </p>
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={runInsulin}
              disabled={starting}
              className="fill-me min-h-12 rounded-[10px] px-5.5 text-[17px] font-semibold disabled:cursor-wait disabled:opacity-70"
            >
              Run the example
            </button>
            <Link to="/tools/compare" className="button-outline glass">
              Compare your own sequences
            </Link>
          </div>
          {error && (
            <p role="alert" className="font-semibold text-bad">
              {error}
            </p>
          )}
        </section>
        {projects.length > 0 && (
          <section className="flex flex-col gap-3.5">
            <h2 className="font-display text-[28px] leading-tight font-semibold">Your projects</h2>
            <ul className="flex flex-col gap-3">
              {projects.map(({ id, title, created_at }) => (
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
            {hasMore && (
              <button
                type="button"
                onClick={() => loadMore(projects.at(-1)!.id)}
                className="button-outline glass self-start"
              >
                Show more
              </button>
            )}
          </section>
        )}
      </Body>
    </>
  );
}
