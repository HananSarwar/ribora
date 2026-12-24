export type Part = { name: string; start: number; end: number };

export type Row = {
  sequence_id: string;
  name: string;
  species: string | null;
  accession: string | null;
  /** Missing in alignments saved before parts were recorded. */
  parts?: Part[];
  aligned: string;
};

type Run<Result> = { id: string; tool_version: string | null; result: Result };

export type Project = { id: string; title: string; created_at: string };

export type Results = {
  project: Project;
  alignment: Run<{ rows: Row[] }> | null;
  tree: Run<{ newick: string }> | null;
};

/** Its message can be shown to the user. */
export class ApiError extends Error {}

async function request<T>(path: string, body?: unknown): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`/api${path}`, {
      method: body === undefined ? "GET" : "POST",
      headers: { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError("Cannot reach Ribora. Check your internet and try again.");
  }
  const data = await response.json().catch(() => null);
  if (!response.ok || data === null) {
    const detail = data?.detail;
    throw new ApiError(
      typeof detail === "string" ? detail : "Something went wrong. Please try again.",
    );
  }
  return data as T;
}

export const api = {
  projects: () => request<Project[]>("/projects"),
  createProject: (title: string) => request<Project>("/projects", { title }),
  addFromUniprot: (projectId: string, accession: string) =>
    request<{ id: string }>(`/projects/${projectId}/sequences/uniprot`, { accession }),
  align: (projectId: string, sequenceIds: string[]) =>
    request<{ id: string }>(`/projects/${projectId}/alignments`, { sequence_ids: sequenceIds }),
  drawTree: (projectId: string, alignmentRunId: string) =>
    request<{ id: string }>(`/projects/${projectId}/trees`, { alignment_run_id: alignmentRunId }),
  results: (projectId: string) =>
    request<Results>(`/projects/${encodeURIComponent(projectId)}/results`),
};
