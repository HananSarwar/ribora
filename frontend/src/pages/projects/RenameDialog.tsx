import { type FormEvent, useState } from "react";

import { Dialog } from "../../components/Dialog";
import { TextField } from "../../components/TextField";
import { api, type Project } from "../../lib/api";

export function RenameDialog({
  project,
  onClose,
  onRenamed,
}: {
  project: Project;
  onClose: () => void;
  onRenamed: (project: Project) => void;
}) {
  const [title, setTitle] = useState(project.title);
  const [error, setError] = useState<string>();

  async function save(event: FormEvent) {
    event.preventDefault();
    setError(undefined);
    try {
      onRenamed(await api.renameProject(project.id, title));
      onClose();
    } catch (problem) {
      setError((problem as Error).message);
    }
  }

  return (
    <Dialog title="Name your project" onClose={onClose}>
      <form onSubmit={save} className="flex flex-col gap-3.5">
        <TextField label="New name" value={title} maxLength={200} required onChange={setTitle} />
        {error && (
          <p role="alert" className="font-semibold text-bad">
            {error}
          </p>
        )}
        <div className="flex flex-wrap justify-end gap-2.5">
          <button type="button" onClick={onClose} className="button-outline">
            Cancel
          </button>
          <button
            type="submit"
            disabled={title.trim() === ""}
            className="fill-me min-h-12 rounded-[10px] px-5.5 font-semibold disabled:cursor-not-allowed disabled:opacity-60"
          >
            Save
          </button>
        </div>
      </form>
    </Dialog>
  );
}
