import { Link, useLocation } from "react-router";

import { useAccount } from "../lib/account";
import { AccountMenu } from "./AccountMenu";
import type { Theme } from "./Layout";

const DOTS: [number, number, string][] = [
  [7, 38, "#17E6B4"],
  [7, 30, "#17D3D0"],
  [7, 22, "#22B8FF"],
  [7, 14, "#4C8DFF"],
  [7, 6, "#7A66FF"],
  [15, 5, "#A04FFF"],
  [23, 7, "#D94FD0"],
  [27, 14, "#FF4FA8"],
  [22, 21, "#FF6A70"],
  [14, 22, "#FF7F50"],
  [19, 27.5, "#FF9A3D"],
  [24, 33, "#FFB93D"],
  [28.5, 38.5, "#FFD84D"],
];

const MENU = [
  { to: "/", label: "Home", icon: "M4 11l8-7 8 7M6 10v10h12V10" },
  { to: "/templates", label: "Templates", icon: "M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z" },
  {
    to: "/tools",
    label: "Tools",
    icon: "M14.500 6a4 4 0 0 0-5 5L4 16.500 7.500 20l5.500-5.500a4 4 0 0 0 5-5L15.500 12 12 8.500z",
  },
  {
    to: "/learn",
    label: "Learn",
    icon: "M12 7c-2-2-5-2-8-2v13c3 0 6 0 8 2 2-2 5-2 8-2V5c-3 0-6 0-8 2zM12 7v13",
  },
  { to: "/projects", label: "My projects", short: "Projects", icon: "M3 6h6l2 2h10v11H3z" },
  {
    to: "/history",
    label: "History",
    icon: "M12 7v5l3 2M4 12a8 8 0 1 0 2.500-5.800L4 8.500M4 4v4.500h4.500",
  },
];

const MOON = "M20 14.500A8.500 8.500 0 0 1 9.500 4a8.500 8.500 0 1 0 10.500 10.500z";
const SUN =
  "M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.400 1.400M17.600 17.600 19 19M5 19l1.400-1.400M17.600 6.400 19 5";

function Icon({ d, size, className }: { d: string; size: number; className?: string }) {
  return (
    <svg
      aria-hidden="true"
      className={className}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={d} />
    </svg>
  );
}

export function Header({ theme, onFlip }: { theme: Theme; onFlip: () => void }) {
  const { pathname } = useLocation();
  const { account } = useAccount();
  const dark = theme === "dark";
  return (
    <header className="flex min-h-18 flex-wrap items-center gap-x-8 gap-y-2 border-b border-line bg-(image:--header) px-10 py-2.5 max-[760px]:min-h-15 max-[760px]:justify-between max-[760px]:px-4 max-[760px]:py-2">
      <Link
        to="/"
        className="flex min-h-11 items-center gap-3 font-display text-[27px] font-bold tracking-[-0.02em]"
      >
        <svg aria-hidden="true" width="32" height="40" viewBox="0 0 35 44">
          <path
            d="M7 38V6L15 5L23 7L27 14L22 21L14 22L28.5 38.5"
            fill="none"
            stroke="var(--fline)"
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
          {DOTS.map(([cx, cy, fill]) => (
            <circle key={fill} cx={cx} cy={cy} r="4.3" fill={fill} />
          ))}
        </svg>
        Ribora
      </Link>
      <nav className="main-nav flex flex-[1_1_320px] flex-wrap gap-1" aria-label="Main">
        {MENU.map(({ to, label, short, icon }) => {
          const active = to === "/" ? pathname === "/" : pathname.startsWith(to);
          return (
            <Link
              key={to}
              to={to}
              aria-current={active ? "page" : undefined}
              className={`flex min-h-11 items-center rounded-lg px-3.5 font-semibold max-[760px]:min-h-12.5 max-[760px]:flex-col max-[760px]:justify-center max-[760px]:gap-0.5 max-[760px]:px-0 max-[760px]:text-xs ${active ? "bg-soft" : ""}`}
            >
              <Icon d={icon} size={22} className="min-[761px]:hidden" />
              <span className={short && "max-[760px]:hidden"}>{label}</span>
              {short && <span className="min-[761px]:hidden">{short}</span>}
            </Link>
          );
        })}
      </nav>
      <div className="flex items-center gap-2.5">
        <Link
          to="/"
          // An empty question, also for someone who is on Home already.
          state={{ question: "" }}
          // On a phone there is no room beside "Log in".
          className={`fill-me flex min-h-11 items-center rounded-lg px-4.5 font-semibold ${account ? "" : "max-[760px]:hidden"}`}
        >
          New task
        </Link>
        <button
          type="button"
          role="switch"
          aria-checked={dark}
          aria-label="Dark theme"
          title={dark ? "Switch to light theme" : "Switch to dark theme"}
          onClick={onFlip}
          className="glass flex size-9 items-center justify-center rounded-full border border-line"
        >
          <Icon d={dark ? MOON : SUN} size={18} />
        </button>
        <AccountMenu />
      </div>
    </header>
  );
}
