import { flowingBackground, type Tint } from "../lib/icons";

export function IconTile({ icon, tint }: { icon: string; tint: Tint }) {
  return (
    <svg
      aria-hidden="true"
      className="flow-slide icon-tile rounded-[14px] p-3"
      width="54"
      height="54"
      viewBox="0 0 36 36"
      fill="none"
      stroke={tint.line}
      strokeWidth="2.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      style={{ backgroundImage: flowingBackground(tint) }}
    >
      <path d={icon} />
    </svg>
  );
}
