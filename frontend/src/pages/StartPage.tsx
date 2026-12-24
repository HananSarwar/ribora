import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router";

import { Body, Hero } from "../components/Hero";
import { api, type Project } from "../lib/api";

// Human, chimpanzee, pig, cow and mouse insulin.
const INSULIN = ["P01308", "P30410", "P01315", "P01317", "P01326"];

/** A simple way in until the designed Home screen is built. */
export function StartPage() {
  const navigate = useNavigate();
  const [projects, setProjects] = useState<Project[]>([]);
  const [doing, setDoing] = useState<string>();
  const [error, setError] = useState<string>();
  // Kept after a failure, so trying again continues in the same project.
  const projectId = useRef<string>(undefined);

  useEffect(() => {
    api.projects().then(setProjects, (problem: Error) => setError(problem.message));
  }, []);

  async function runInsulin() {
    setError(undefined);
    try {
      setDoing("Getting insulin from UniProt");
      projectId.current ??= (await api.createProject("Insulin in mammals")).id;
      const ids: string[] = [];
      for (const accession of INSULIN) {
        ids.push((await api.addFromUniprot(projectId.current, accession)).id);
      }
      setDoing("Lining the sequences up");
      const alignment = await api.align(projectId.current, ids);
      setDoing("Drawing the family tree");
      await api.drawTree(projectId.current, alignment.id);
      await navigate(`/projects/${projectId.current}`);
    } catch (problem) {
      setError((problem as Error).message);
      setDoing(undefined);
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
          <button
            type="button"
            onClick={runInsulin}
            disabled={doing !== undefined}
            className="fill-me min-h-12 rounded-[10px] px-5.5 text-[17px] font-semibold disabled:cursor-wait disabled:opacity-70"
          >
            Run the example
          </button>
          <p aria-live="polite" className={error ? "font-semibold text-bad" : "text-mut"}>
            {error ?? (doing && `${doing}…`)}
          </p>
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
          </section>
        )}
      </Body>
    </>
  );
}
