import { useEffect } from "react";

import { useNotice } from "../lib/notice";

const SHOWN_MS = 7000;

/** The newest message, in a corner. It leaves by itself. */
export function Notice() {
  const { notice, dismiss } = useNotice();

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(dismiss, SHOWN_MS);
    return () => clearTimeout(timer);
  }, [notice, dismiss]);

  return (
    // Always there, because screen readers only announce changes inside it.
    <div
      role="status"
      className="pointer-events-none fixed top-21 right-5 left-5 z-70 flex justify-end print:hidden"
    >
      {notice && (
        <div className="swap panel fill-solid pointer-events-auto flex max-w-110 items-center gap-3 py-2 pr-2 pl-4">
          <svg
            aria-hidden="true"
            className="flex-none text-me"
            width="24"
            height="24"
            viewBox="0 0 22 22"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <circle cx="11" cy="11" r="9" />
            <path d="m7 11.5 3 3 5-6" />
          </svg>
          <p className="min-w-0 font-semibold [overflow-wrap:anywhere]">{notice.text}</p>
          <button
            type="button"
            aria-label="Close message"
            onClick={dismiss}
            className="flex size-11 flex-none items-center justify-center rounded-lg"
          >
            <svg
              aria-hidden="true"
              width="18"
              height="18"
              viewBox="0 0 18 18"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
            >
              <path d="M4 4l10 10M14 4 4 14" />
            </svg>
          </button>
        </div>
      )}
    </div>
  );
}
