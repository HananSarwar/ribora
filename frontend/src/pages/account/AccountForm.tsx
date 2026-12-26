import { type FormEvent, type ReactNode, useState } from "react";
import { Link, Navigate, useLocation } from "react-router";

import { Body, Hero } from "../../components/Hero";
import { useAccount } from "../../lib/account";
import type { Account } from "../../lib/api";

/** Where to go after logging in, and what that screen needs. */
export type AfterLogin = { to: string; state?: unknown };

/** What the Log in and Sign up screens share. */
export function AccountForm({
  title,
  intro,
  action,
  other,
  onSubmit,
  children,
}: {
  title: string;
  intro: string;
  action: string;
  /** The way to the other of the two screens. */
  other: { question: string; to: string; label: string };
  onSubmit: () => Promise<Account>;
  children: ReactNode;
}) {
  const { account, setAccount } = useAccount();
  const after = useLocation().state as AfterLogin | null;
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string>();

  if (account) return <Navigate to={after?.to ?? "/"} state={after?.state} replace />;

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError(undefined);
    setSending(true);
    try {
      setAccount(await onSubmit());
    } catch (problem) {
      setError((problem as Error).message);
      setSending(false);
    }
  }

  return (
    <>
      <Hero crumbs={[{ label: "Home", to: "/" }, { label: title }]} title={title} intro={intro} vivid />
      <Body>
        <form
          onSubmit={submit}
          className="panel glass flex w-full max-w-120 flex-col gap-5 p-6 max-[760px]:p-4"
        >
          {children}
          {error && (
            <p role="alert" className="font-semibold text-bad">
              {error}
            </p>
          )}
          <button
            type="submit"
            disabled={sending}
            className="fill-me min-h-12 rounded-[10px] px-5.5 text-[17px] font-semibold disabled:cursor-wait disabled:opacity-70"
          >
            {sending ? "One moment…" : action}
          </button>
          <p>
            {other.question}{" "}
            <Link
              to={other.to}
              state={after}
              className="font-semibold text-me underline underline-offset-3"
            >
              {other.label}
            </Link>
          </p>
        </form>
      </Body>
    </>
  );
}
