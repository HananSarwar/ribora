import { useEffect, useState } from "react";
import { Link } from "react-router";

import { api, type Progress } from "../../lib/api";
import { heading } from "../../lib/progress";
import { Section } from "./Section";

/** The newest project, if there is one. */
export function LatestProject() {
  const [latest, setLatest] = useState<Progress>();

  useEffect(() => {
    let current = true;
    async function load() {
      const [project] = await api.projects({ limit: 1 });
      if (!project) return;
      const progress = await api.progress(project.id);
      if (current) setLatest(progress);
    }
    // The page works without this, so a problem here needs no message.
    load().catch(console.error);
    return () => {
      current = false;
    };
  }, []);

  if (!latest) return null;
  const { project, status, steps } = latest;
  return (
    <Section title="Continue where you stopped" more={{ to: "/projects", label: "See all projects" }}>
      <Link
        to={`/projects/${project.id}`}
        className="panel glass flex flex-wrap items-center justify-between gap-x-6 gap-y-2 px-5 py-4.5"
      >
        <span className="flex min-w-0 flex-col">
          <strong className="text-lg font-semibold">{project.title}</strong>
          <span className="text-mut">
            {status === "done" ? `All ${steps.length} steps finished.` : heading(latest, false)}
          </span>
        </span>
        <span className="font-semibold text-me">
          {status === "done" ? "Open results" : "Open"}
        </span>
      </Link>
    </Section>
  );
}
