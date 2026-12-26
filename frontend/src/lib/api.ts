import type { ReportChanges } from "./report/document";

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

export type AlignerId = "clustalo" | "mafft";
export type ToolId = "uniprot" | "blast" | AlignerId | "fasttree";

export function isAligner(tool: string): tool is AlignerId {
  return tool === "clustalo" || tool === "mafft";
}

/** "given" keeps the order, "similar" sorts by likeness to the first. */
export type Order = "given" | "similar";

/** A UniProt entry, or a sequence the user pasted. */
export type Item = { accession: string } | { name: string; residues: string };

type Run<Result> = { id: string; tool_version: string | null; result: Result };

export type Account = { id: string; name: string; email: string; roll_no: string | null };

export type Project = { id: string; title: string; created_at: string };

export type StepStatus = "queued" | "running" | "done" | "failed";
/** "draft" is a plan that waits for the user. */
export type Status = StepStatus | "stopped" | "draft";

export type StepProgress = { tool_id: ToolId; status: StepStatus; error: string | null };

/** A project in the list, with how far it is. */
export type ProjectSummary = Project & {
  /** Null, like the status, when the project has nothing to run. */
  made_by: "ai" | "user" | null;
  status: Status | null;
  /** There is no approved plan yet. */
  planning: boolean;
  steps: number;
};

/** Something that ran. */
export type HistoryEvent = {
  id: string;
  project_id: string;
  project_title: string;
  /** "planner" is the AI making a plan. */
  tool_id: ToolId | "planner";
  tool_version: string | null;
  run_by: "ai" | "user";
  status: "done" | "failed";
  error: string | null;
  finished_at: string;
  /** How many sequences or matches it was about. */
  count: number | null;
  /** What the user asked, if the AI made a plan. */
  question: string | null;
  order: Order | null;
  /** Whether UniProt told about matches. Otherwise it gave sequences. */
  is_facts: boolean;
};

export type HistoryFilter = "all" | "ai" | "user" | "failed";

export type Progress = {
  project: Project;
  /** There is no approved plan yet. */
  planning: boolean;
  /** Null when the project has nothing to run. */
  status: Status | null;
  /** How many others start before this one. */
  ahead: number;
  steps: StepProgress[];
};

export type PlannedProtein = {
  accession: string;
  protein: string;
  species: string;
  length: number;
  chosen: boolean;
};

export type Plan = {
  /** "cannot" when the AI explains in `message` why it cannot plan this. */
  task: "compare" | "search" | "cannot";
  message: string;
  aligner: AlignerId;
  draw_tree: boolean;
  /** The sequence to search with, if the question had one. */
  sequence: string | null;
  /** The first one is the reference and always takes part. */
  proteins: PlannedProtein[];
  /** What UniProt does not have. */
  missing: string[];
};

export type PlanProgress = {
  project: Project;
  question: string;
  status: Status;
  ahead: number;
  error: string | null;
  plan: Plan | null;
};

export type Hit = {
  accession: string;
  name: string;
  species: string;
  /** Per cent of the letters that are the same, where the two match. */
  identity: number;
  /** Per cent of the searched sequence that takes part in the match. */
  coverage: number;
  evalue: number;
};

export type Matches = {
  query: {
    name: string;
    species: string | null;
    accession: string | null;
    kind: "protein" | "dna" | "rna";
    letters: number;
  };
  /** The best ones first. */
  hits: Hit[];
  /** Versions of BLAST and of the library, for reports. */
  searched_with: string;
  /** What the best known match does in the body. */
  function: { accession: string; text: string } | null;
};

export type Alignment = Run<{ rows: Row[] }> & {
  tool_id: AlignerId;
  /** Missing in the first alignments, which were all proteins. */
  settings: { kind?: "protein" | "dna" | "rna" };
};

export type Tree = Run<{ newick: string }>;

export type Results = {
  project: Project;
  status: Status | null;
  /** Null, like the status, when the project has nothing to run. */
  made_by: "ai" | "user" | null;
  /** The first run, if this project repeats one. */
  repeats_id: string | null;
  /** The newest project that repeats this one. */
  repeated_by_id: string | null;
  matches: Run<Matches> | null;
  alignment: Alignment | null;
  tree: Tree | null;
};

/** Its message can be shown to the user. */
export class ApiError extends Error {
  /** Whether the same request may work a little later. */
  mayPass: boolean;

  constructor(message: string, mayPass: boolean) {
    super(message);
    this.mayPass = mayPass;
  }
}

const LOGGED_OUT = 401;
let tellLoggedOut = () => {};

/** Call this when a request shows that nobody is logged in any more. Returns how to stop. */
export function onLoggedOut(callback: () => void): () => void {
  tellLoggedOut = callback;
  return () => {
    tellLoggedOut = () => {};
  };
}

async function request<T>(path: string, options: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`/api${path}`, options);
  } catch {
    throw new ApiError("Cannot reach Ribora. Check your internet and try again.", true);
  }
  if (response.status === 204) return undefined as T;
  // Errors from a proxy are not JSON.
  const data = await response.json().catch(() => undefined);
  if (response.status === LOGGED_OUT) tellLoggedOut();
  if (!response.ok || data === undefined) {
    const detail = data?.detail;
    throw new ApiError(
      typeof detail === "string" ? detail : "Something went wrong. Please try again.",
      response.status >= 500,
    );
  }
  return data as T;
}

const get = <T>(path: string) => request<T>(path, { method: "GET" });
const send = <T>(method: "POST" | "PUT" | "PATCH" | "DELETE", path: string, body: unknown = {}) =>
  request<T>(path, {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
const post = <T>(path: string, body?: unknown) => send<T>("POST", path, body);
const projectPath = (projectId: string) => `/projects/${encodeURIComponent(projectId)}`;

type Page = { limit: number; after?: string };

function query({ limit, after, ...others }: Page & { show?: string }) {
  const values = new URLSearchParams({ ...others, limit: String(limit) });
  if (after) values.set("after", after);
  return values;
}

export const api = {
  /** Who is logged in, or null. */
  account: () => get<Account | null>("/account"),
  signUp: (details: { name: string; email: string; password: string; roll_no: string | null }) =>
    post<Account>("/account", details),
  logIn: (details: { email: string; password: string }) => post<Account>("/login", details),
  logOut: () => post<void>("/logout"),
  /** The newest projects, or the ones that come after a given project. */
  projects: (page: Page) => get<ProjectSummary[]>(`/projects?${query(page)}`),
  /** What ran, newest first, in pages like the projects. */
  history: (page: Page & { show: HistoryFilter }) => get<HistoryEvent[]>(`/history?${query(page)}`),
  renameProject: (projectId: string, title: string) =>
    send<Project>("PATCH", projectPath(projectId), { title }),
  deleteProject: (projectId: string) => send<void>("DELETE", projectPath(projectId)),
  /** Ask the AI for a plan, in a new project. Follow it with `plan`. */
  ask: (question: string) => post<Project>("/questions", { question }),
  plan: (projectId: string) => get<PlanProgress>(`${projectPath(projectId)}/plan`),
  /** Run a plan with these proteins. */
  approve: (projectId: string, accessions: string[]) =>
    post<void>(`${projectPath(projectId)}/approve`, { accessions }),
  /** Queue a comparison in a new project. Follow it with `progress`. */
  compare: (body: {
    items: Item[];
    title?: string;
    tool?: AlignerId;
    order?: Order;
    /** The project that this one repeats. */
    repeats_id?: string;
  }) => post<Project>("/comparisons", body),
  /** Queue a search for similar proteins in a new project. Follow it with `progress`. */
  search: (item: Item) => post<Project>("/searches", item),
  /** What the user entered for a comparison or search. */
  items: (projectId: string) => get<Item[]>(`${projectPath(projectId)}/items`),
  progress: (projectId: string) => get<Progress>(`${projectPath(projectId)}/progress`),
  results: (projectId: string) => get<Results>(`${projectPath(projectId)}/results`),
  /** What the user changed in the report. */
  report: (projectId: string) => get<ReportChanges>(`${projectPath(projectId)}/report`),
  saveReport: (projectId: string, changes: ReportChanges) =>
    send<void>("PUT", `${projectPath(projectId)}/report`, changes),
  stop: (projectId: string) => post<void>(`${projectPath(projectId)}/stop`),
  retry: (projectId: string) => post<void>(`${projectPath(projectId)}/retry`),
};
