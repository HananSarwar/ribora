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

export type ToolId = "clustalo" | "mafft";

/** "given" keeps the order, "similar" sorts by likeness to the first. */
export type Order = "given" | "similar";

/** A UniProt entry, or a sequence the user pasted. */
export type Item = { accession: string } | { name: string; residues: string };

type Run<Result> = { id: string; tool_version: string | null; result: Result };

export type Project = { id: string; title: string; created_at: string };

export type Results = {
  project: Project;
  alignment:
    | (Run<{ rows: Row[] }> & {
        tool_id: ToolId;
        /** Missing in the first alignments, which were all proteins. */
        settings: { kind?: "protein" | "dna" | "rna" };
      })
    | null;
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
  /** Save the sequences in a new project, line them up and draw their tree. */
  compare: (body: { items: Item[]; title?: string; tool?: ToolId; order?: Order }) =>
    request<Project>("/comparisons", body),
  results: (projectId: string) =>
    request<Results>(`/projects/${encodeURIComponent(projectId)}/results`),
};
