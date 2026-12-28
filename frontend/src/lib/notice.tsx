import { createContext, type ReactNode, useCallback, useContext, useMemo, useState } from "react";

/** A short message that something worked. An object, so that the same text can show twice. */
type NoticeMessage = { text: string };

type NoticeState = {
  notice: NoticeMessage | null;
  /** Show a message on whatever screen comes next. */
  notify: (text: string) => void;
  dismiss: () => void;
};

const NoticeContext = createContext<NoticeState | null>(null);

export function NoticeProvider({ children }: { children: ReactNode }) {
  const [notice, setNotice] = useState<NoticeMessage | null>(null);
  const notify = useCallback((text: string) => setNotice({ text }), []);
  const dismiss = useCallback(() => setNotice(null), []);
  const value = useMemo(() => ({ notice, notify, dismiss }), [notice, notify, dismiss]);
  return <NoticeContext value={value}>{children}</NoticeContext>;
}

export function useNotice(): NoticeState {
  const state = useContext(NoticeContext);
  if (!state) throw new Error("useNotice needs a NoticeProvider around it");
  return state;
}
