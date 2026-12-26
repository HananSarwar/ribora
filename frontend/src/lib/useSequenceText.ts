import { useEffect, useState } from "react";
import { useSearchParams } from "react-router";

import { api } from "./api";
import { write } from "./fasta";

/**
 * The text of a SequenceField. It starts with the example, with the UniProt IDs in
 * ?ids=..., or with the sequences of the project that ?project=... names.
 */
export function useSequenceText(example: string) {
  const [params] = useSearchParams();
  const projectId = params.get("project");
  const ids = params.get("ids")?.split(",").join("\n");
  const [text, setText] = useState(ids ?? (projectId ? "" : example));
  const [error, setError] = useState<string>();

  useEffect(() => {
    if (!projectId) return;
    let current = true;
    api.items(projectId).then(
      (saved) => {
        // Keep what the user may have typed in the meantime.
        if (current) setText((typed) => typed || write(saved));
      },
      (problem: Error) => current && setError(problem.message),
    );
    return () => {
      current = false;
    };
  }, [projectId]);

  return { text, setText, error, projectId };
}
