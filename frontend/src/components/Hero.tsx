import type { CSSProperties, ReactNode } from "react";
import { Link } from "react-router";

import cell from "../assets/cell.webp";
import helix from "../assets/helix.svg";

const CELLS: { right: string; top: number; size: number; hue: number; blur: number; delay: number }[] = [
  { right: "27%", top: 14, size: 92, hue: 150, blur: 1.2, delay: -3 },
  { right: "11%", top: -26, size: 210, hue: 0, blur: 0, delay: -6 },
  { right: "-3%", top: 66, size: 150, hue: 230, blur: 0.6, delay: -9 },
];

type Crumb = { label: string; to?: string };

/** Moving colours with the DNA strip. `children` lie between the two. */
export function HeroBackground({ children }: { children?: ReactNode }) {
  return (
    <>
      <div aria-hidden="true" className="sway" />
      {children}
      <div aria-hidden="true" className="absolute inset-x-0 bottom-1.5 h-13.5 overflow-hidden">
        <img className="helix" src={helix} alt="" width={4800} height={54} />
      </div>
    </>
  );
}

function Cells({ vivid }: { vivid: boolean }) {
  return (
    <div
      aria-hidden="true"
      className={`cells absolute inset-0 mx-auto max-w-360 ${vivid ? "cells-vivid" : "opacity-30"}`}
    >
      {CELLS.map(({ right, top, size, hue, blur, delay }) => (
        <div
          key={right}
          className="cell"
          style={{ right, top, width: size, height: size, animationDelay: `${delay}s` }}
        >
          <img
            src={cell}
            alt=""
            style={
              {
                "--hue": `${hue}deg`,
                "--blur": `${blur}px`,
                animationDelay: `${delay * 2}s`,
              } as CSSProperties
            }
          />
        </div>
      ))}
    </div>
  );
}

export function Breadcrumb({ crumbs }: { crumbs: Crumb[] }) {
  return (
    <nav aria-label="Breadcrumb" className="text-[15px]">
      <ol className="flex min-h-8 flex-wrap items-center gap-x-2.5 gap-y-1">
        {crumbs.map(({ label, to }, i) => (
          <li key={label} className="flex items-center gap-2.5">
            {i > 0 && (
              <span aria-hidden="true" className="text-mut">
                /
              </span>
            )}
            {to ? (
              <Link to={to} className="flex min-h-8 items-center text-mut2 hover:text-ink">
                {label}
              </Link>
            ) : (
              <span aria-current="page" className="font-semibold">
                {label}
              </span>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}

/** The top of a screen: breadcrumb, title and actions over the moving background. */
export function Hero({
  crumbs,
  title,
  intro,
  vivid = false,
  children,
}: {
  crumbs: Crumb[];
  title: string;
  intro?: string;
  /** Show the cells in full colour. Keep it off where buttons lie over them. */
  vivid?: boolean;
  children?: ReactNode;
}) {
  return (
    <div className="relative overflow-hidden">
      <HeroBackground>
        <Cells vivid={vivid} />
      </HeroBackground>
      <div className="enter relative mx-auto flex max-w-300 flex-col gap-5 px-10 pt-3.5 pb-18.5 max-[760px]:px-5">
        <Breadcrumb crumbs={crumbs} />
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-col gap-2.5">
            <h1 className="font-display text-[38px] leading-[1.15] font-bold text-balance [overflow-wrap:anywhere]">
              {title}
            </h1>
            {intro && <p className="max-w-[64ch] text-lg text-mut2">{intro}</p>}
          </div>
          {children}
        </div>
      </div>
    </div>
  );
}

/** The part of a screen below the hero. */
export function Body({ children }: { children: ReactNode }) {
  return (
    <div className="enter mx-auto flex max-w-300 flex-col gap-7 px-10 pt-8 pb-14 max-[760px]:px-5">
      {children}
    </div>
  );
}
