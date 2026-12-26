import { useCallback, useEffect, useRef, useState } from "react";

const WAIT_MS = 800;

export type SaveState = "saved" | "saving" | "failed";

/**
 * Saves a value shortly after the last change, and at once when the user leaves
 * the screen. Pass a `save` that stays the same between renders.
 */
export function useAutosave<T>(save: (value: T) => Promise<void>) {
  const [state, setState] = useState<SaveState>("saved");
  const waiting = useRef<{ value: T; timer: ReturnType<typeof setTimeout> }>(undefined);

  const saveNow = useCallback(async () => {
    if (!waiting.current) return;
    const { value, timer } = waiting.current;
    clearTimeout(timer);
    waiting.current = undefined;
    try {
      await save(value);
      // Something newer may be waiting by now.
      if (!waiting.current) setState("saved");
    } catch {
      setState("failed");
    }
  }, [save]);

  const saveSoon = useCallback(
    (value: T) => {
      clearTimeout(waiting.current?.timer);
      waiting.current = { value, timer: setTimeout(saveNow, WAIT_MS) };
      setState("saving");
    },
    [saveNow],
  );

  useEffect(() => () => void saveNow(), [saveNow]);
  return { state, saveSoon };
}
