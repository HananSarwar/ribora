import { Navigate, Outlet, useLocation } from "react-router";

import { useAccount } from "../lib/account";
import type { AfterLogin } from "../pages/account/AccountForm";

/** Screens inside this one are only for people who are logged in. */
export function RequireAccount() {
  const { account } = useAccount();
  const { pathname, search } = useLocation();
  if (account === undefined) return null;
  if (account === null) {
    const next: AfterLogin = { to: pathname + search };
    return <Navigate to="/login" state={next} replace />;
  }
  return <Outlet />;
}
