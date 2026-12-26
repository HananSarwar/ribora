import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";

import { type Account, api, onLoggedOut } from "./api";

type AccountState = {
  /** Undefined until we know, and null for guests. */
  account: Account | null | undefined;
  /** After logging in or signing up. */
  setAccount: (account: Account) => void;
  logOut: () => Promise<void>;
};

const AccountContext = createContext<AccountState | null>(null);

export function AccountProvider({ children }: { children: ReactNode }) {
  const [account, setAccount] = useState<Account | null>();

  useEffect(() => {
    // Whoever cannot reach Ribora is a guest for now. The next request explains the problem.
    api.account().then(setAccount, () => setAccount(null));
    // The login can also end on its own, for example after 30 days.
    return onLoggedOut(() => setAccount(null));
  }, []);

  const logOut = useCallback(async () => {
    await api.logOut();
    setAccount(null);
  }, []);

  const value = useMemo(() => ({ account, setAccount, logOut }), [account, logOut]);
  return <AccountContext value={value}>{children}</AccountContext>;
}

export function useAccount(): AccountState {
  const state = useContext(AccountContext);
  if (!state) throw new Error("useAccount needs an AccountProvider around it");
  return state;
}
