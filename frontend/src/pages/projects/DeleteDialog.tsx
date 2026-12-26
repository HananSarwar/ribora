import { useState } from "react";

import { Dialog } from "../../components/Dialog";
import { api, type Project } from "../../lib/api";

export function DeleteDialog({
  project,
  onClose,
  onDeleted,
}: {
  project: Project;
  onClose: () => void;
  onDeleted: () => void;
}) {
  const [error, setError] = useState<string>();

  async function remove() {
    setError(undefined);
    try {
      await api.deleteProject(project.id);
      onDeleted();
      onClose();
    } catch (problem) {
      setError((problem as Error).message);
    }
  }

  return (
    <Dialog title="Delete this project?" onClose={onClose}>
      <p className="[overflow-wrap:anywhere]">
        <strong className="font-semibold">{project.title}</strong> and all its results will be gone.
        You cannot undo this.
      </p>
      {error && (
        <p role="alert" className="font-semibold text-bad">
          {error}
        </p>
      )}
      <div className="flex flex-wrap justify-end gap-2.5">
        <button type="button" onClick={onClose} className="button-outline">
          Keep it
        </button>
        <button
          type="button"
          onClick={remove}
          className="min-h-12 rounded-[10px] border-[1.5px] border-bad px-5.5 font-semibold text-bad"
        >
          Delete
        </button>
      </div>
    </Dialog>
  );
}
