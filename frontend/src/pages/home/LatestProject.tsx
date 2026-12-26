import { useEffect, useState } from "react";
import { Link } from "react-router";

import { api, type ProjectSummary } from "../../lib/api";
import { describeProject } from "../../lib/projects";
import { Section } from "./Section";

/** The newest project, if there is one. */
export function LatestProject() {
  const [project, setProject] = useState<ProjectSummary>();

  useEffect(() => {
    let current = true;
    api.projects({ limit: 1 }).then(
      ([newest]) => current && setProject(newest),
      // The page works without this, so a problem here needs no message.
      console.error,
    );
    return () => {
      current = false;
    };
  }, []);

  if (!project) return null;
  const { place, next } = describeProject(project);
  return (
    <Section title="Continue where you stopped" more={{ to: "/projects", label: "See all projects" }}>
      <Link
        to={`/projects/${project.id}`}
        className="panel glass flex flex-wrap items-center justify-between gap-x-6 gap-y-2 px-5 py-4.5"
      >
        <span className="flex min-w-0 flex-col">
          <strong className="text-lg font-semibold">{project.title}</strong>
          <span className="text-mut">{place}</span>
        </span>
        <span className="font-semibold text-me">{next}</span>
      </Link>
    </Section>
  );
}
