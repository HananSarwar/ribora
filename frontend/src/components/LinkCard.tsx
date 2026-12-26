import { Link } from "react-router";

import type { Tint } from "../lib/icons";
import { IconTile } from "./IconTile";

export type Card = {
  to: string;
  /** Passed to the next screen, for example a question to fill in. */
  state?: { question: string };
  title: string;
  text: string;
  icon: string;
  tint: Tint;
};

export function LinkCard({ to, state, title, text, icon, tint }: Card) {
  return (
    <Link to={to} state={state} className="panel glass flex flex-col items-start gap-2 p-5">
      <IconTile icon={icon} tint={tint} />
      <strong className="text-[19px] font-semibold">{title}</strong>
      <span className="text-mut2">{text}</span>
    </Link>
  );
}
