import { useEffect, useState } from "react";
import { Outlet, useLocation } from "react-router";

import { ErrorBoundary } from "./ErrorBoundary";
import { Header } from "./Header";
import { Notice } from "./Notice";

export type Theme = "dark" | "light";
const THEME_KEY = "ribora-theme";

export function Layout() {
  const [theme, setTheme] = useState<Theme>(() =>
    localStorage.getItem(THEME_KEY) === "light" ? "light" : "dark",
  );
  const { pathname, hash } = useLocation();

  useEffect(() => localStorage.setItem(THEME_KEY, theme), [theme]);
  useEffect(() => {
    // A screen scrolls to its own #part.
    if (hash) return;
    // New browsers return a promise here, which an effect must not return.
    void window.scrollTo(0, 0);
  }, [pathname, hash]);

  return (
    <div data-theme={theme} className="page font-sans text-base leading-normal">
      <div className="print:hidden">
        <Header theme={theme} onFlip={() => setTheme(theme === "dark" ? "light" : "dark")} />
      </div>
      <Notice />
      {/* The key makes each screen start fresh and play its entrance. */}
      <main key={pathname}>
        <ErrorBoundary>
          <Outlet />
        </ErrorBoundary>
      </main>
    </div>
  );
}
