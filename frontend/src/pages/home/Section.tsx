import type { ReactNode } from "react";
import { Link } from "react-router";

/** A titled part of the Home screen, with a link to everything of its kind. */
export function Section({
  title,
  more,
  children,
}: {
  title: string;
  more: { to: string; label: string };
  children: ReactNode;
}) {
  return (
    <section className="flex flex-col gap-3.5">
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1">
        <h2 className="font-display text-[28px] leading-tight font-semibold">{title}</h2>
        <Link to={more.to} className="flex min-h-11 items-center font-semibold text-me">
          {more.label}
        </Link>
      </div>
      {children}
    </section>
  );
}
