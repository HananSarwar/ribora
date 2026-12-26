import { type Ref, useMemo } from "react";

import { layout, LEAF_X, parseNewick, rootInMiddle } from "../../lib/tree";

/** The tree in one colour, for paper. */
export function TreeFigure({
  newick,
  names,
  ref,
}: {
  newick: string;
  names: string[];
  ref: Ref<SVGSVGElement>;
}) {
  const { nodes, height } = useMemo(() => layout(rootInMiddle(parseNewick(newick))), [newick]);
  const root = nodes[0]!;
  return (
    <svg
      ref={ref}
      role="img"
      aria-label={`Tree of ${names.join(", ")}`}
      viewBox={`0 0 720 ${height}`}
      className="h-auto w-full max-w-160"
    >
      <g fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round">
        <path d={`M60 ${root.y}H${root.x}`} />
        {nodes.map(
          ({ x, y, parent }) =>
            parent && <path key={`${x} ${y}`} d={`M${parent.x} ${parent.y}V${y}H${x}`} />,
        )}
      </g>
      {nodes.map(
        ({ leaf, y }) =>
          leaf !== undefined && (
            <text key={leaf} x={LEAF_X + 14} y={y + 7} fontSize="20" fill="currentColor">
              {names[leaf]}
            </text>
          ),
      )}
    </svg>
  );
}
