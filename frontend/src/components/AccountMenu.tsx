import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router";

import { useAccount } from "../lib/account";

/** "Log in" for guests. For everyone else their initial, with a menu behind it. */
export function AccountMenu() {
  const { account, logOut } = useAccount();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string>();
  const menu = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    function close(event: MouseEvent | KeyboardEvent) {
      const isOutside = event instanceof MouseEvent && !menu.current!.contains(event.target as Node);
      if (isOutside || (event instanceof KeyboardEvent && event.key === "Escape")) setOpen(false);
    }
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", close);
    };
  }, [open]);

  if (account === undefined) return null;
  if (account === null) {
    return (
      <Link
        to="/login"
        className="glass flex min-h-11 items-center rounded-lg border-[1.5px] border-me px-4 font-semibold text-me"
      >
        Log in
      </Link>
    );
  }

  async function leave() {
    setError(undefined);
    try {
      await logOut();
      setOpen(false);
      await navigate("/");
    } catch (problem) {
      setError((problem as Error).message);
    }
  }

  return (
    <div ref={menu} className="relative">
      <button
        type="button"
        aria-expanded={open}
        aria-label={`Account of ${account.name}`}
        title={account.name}
        onClick={() => setOpen(!open)}
        className="flex size-9 items-center justify-center rounded-full bg-ai-fill font-bold text-on-ai uppercase"
      >
        {[...account.name][0]}
      </button>
      {open && (
        <div className="panel fill-solid absolute top-11 right-0 z-60 flex w-64 flex-col gap-3 p-4">
          <div className="min-w-0">
            <p className="truncate font-semibold">{account.name}</p>
            <p className="truncate text-[15px] text-mut">{account.email}</p>
            {account.roll_no && <p className="text-[15px] text-mut">{account.roll_no}</p>}
          </div>
          <button type="button" onClick={leave} className="button-outline min-h-10!">
            Log out
          </button>
          {error && (
            <p role="alert" className="text-[15px] font-semibold text-bad">
              {error}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
