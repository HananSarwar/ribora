import { Link } from "react-router";

import type { Tint } from "../lib/icons";
import { ComingSoonTag } from "./ComingSoonTag";
import { IconTile } from "./IconTile";

export type Card = {
  /** Missing while the screen is not built yet. */
  to?: string;
  /** Passed to the next screen, for example a question to fill in. */
  state?: { question: string };
  title: string;
  text: string;
  icon: string;
  tint: Tint;
};

const LOOK = "panel glass flex flex-col gap-2 p-5";

export function LinkCard({ to, state, title, text, icon, tint }: Card) {
  const content = (
    <>
      <div className="flex items-start justify-between">
        <IconTile icon={icon} tint={tint} />
        {!to && <ComingSoonTag />}
      </div>
      <strong className="text-[19px] font-semibold">{title}</strong>
      <span className="text-mut2">{text}</span>
    </>
  );
  return to ? (
    <Link to={to} state={state} className={LOOK}>
      {content}
    </Link>
  ) : (
    <div className={LOOK}>{content}</div>
  );
}
