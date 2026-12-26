import { Link } from "react-router";

import type { ProjectSummary } from "../../lib/api";
import { describeMaker, describeProject } from "../../lib/projects";

const HEAD = [
  { name: "Project", width: "w-[32%]" },
  { name: "How it was made", width: "w-[18%]" },
  { name: "Where you are", width: "w-[26%]" },
  { name: "Next", width: "w-[14%]" },
];
const CELL = "border-t border-line px-4 py-3.5 align-middle";
const PEN = "M4 20h4L19 9l-4-4L4 16zM13 7l4 4";
const BIN = "M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13M10 11v5M14 11v5";

export function ProjectTable({
  projects,
  onRename,
  onDelete,
}: {
  projects: ProjectSummary[];
  onRename: (project: ProjectSummary) => void;
  onDelete: (project: ProjectSummary) => void;
}) {
  return (
    <div className="overflow-x-auto">
      <table
        aria-label="My projects"
        className="glass w-full min-w-190 border-separate border-spacing-0 overflow-clip rounded-xl border border-line text-left"
      >
        <thead className="bg-soft text-[15px] text-mut2">
          <tr>
            {HEAD.map(({ name, width }) => (
              <th key={name} scope="col" className={`${width} px-4 py-3 font-semibold`}>
                {name}
              </th>
            ))}
            <th scope="col">
              <span className="sr-only">Rename or delete</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {projects.map((project) => {
            const { place, next } = describeProject(project);
            return (
              <tr key={project.id}>
                <th scope="row" className={`${CELL} font-semibold [overflow-wrap:anywhere]`}>
                  {project.title}
                  <span className="block text-[15px] font-normal text-mut">
                    {new Date(project.created_at).toLocaleDateString(undefined, {
                      dateStyle: "medium",
                    })}
                  </span>
                </th>
                <td className={CELL}>{describeMaker(project)}</td>
                <td className={CELL}>{place}</td>
                <td className={CELL}>
                  <Link
                    to={`/projects/${project.id}`}
                    aria-label={`${next}: ${project.title}`}
                    className="font-semibold text-me underline-offset-3 hover:underline"
                  >
                    {next}
                  </Link>
                </td>
                <td className={`${CELL} pl-0`}>
                  <div className="flex justify-end gap-1">
                    <IconButton icon={PEN} label={`Rename ${project.title}`} onClick={() => onRename(project)} />
                    <IconButton icon={BIN} label={`Delete ${project.title}`} onClick={() => onDelete(project)} />
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function IconButton({ icon, label, onClick }: { icon: string; label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      className="flex size-9 items-center justify-center rounded-full text-mut2 hover:bg-soft"
    >
      <svg
        aria-hidden="true"
        width="18"
        height="18"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d={icon} />
      </svg>
    </button>
  );
}
