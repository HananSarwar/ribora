import { useEffect, useState } from "react";

import { ApiError } from "./api";

type Polling<T> = {
  /** Start over, for example because the user changed something. */
  askAgain: () => void;
  value?: T;
  /** Something that asking again will not solve. */
  error?: string;
  /** The last question got no answer. We keep asking. */
  offline: boolean;
};

type State<T> = Omit<Polling<T>, "askAgain">;

const OFFLINE_WAIT_MS = 3000;

/**
 * Ask again and again, until `nextWait` returns undefined instead of a number
 * of milliseconds. A new `ask` or `nextWait` starts over.
 */
export function usePolling<T>(
  ask: () => Promise<T>,
  nextWait: (value: T) => number | undefined,
): Polling<T> {
  const [state, setState] = useState<State<T>>({ offline: false });
  const [round, setRound] = useState(0);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    let active = true;

    async function poll() {
      let wait: number | undefined;
      try {
        const value = await ask();
        if (!active) return;
        setState({ value, offline: false });
        wait = nextWait(value);
      } catch (problem) {
        if (!active) return;
        if (problem instanceof ApiError && problem.mayPass) {
          setState((last) => ({ ...last, offline: true }));
          wait = OFFLINE_WAIT_MS;
        } else {
          setState({ error: (problem as Error).message, offline: false });
        }
      }
      if (wait !== undefined) timer = setTimeout(poll, wait);
    }

    void poll();
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [ask, nextWait, round]);

  return { ...state, askAgain: () => setRound((last) => last + 1) };
}
