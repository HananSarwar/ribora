import { useMemo, useState } from "react";

import {
  changes,
  describeChange,
  finishedLength,
  fullLength,
  inSentence,
  lines,
} from "../../lib/alignment";
import { layout, LEAF_X, parseNewick, rootInMiddle, route } from "../../lib/tree";
import { Letters } from "./Letters";
import { StepTitle } from "../../components/Table";
import type { Comparison } from "./comparison";

const MAX_NAME = 14;
// A long protein shows only the lines with a change.
const SHOW_ALL_LINES = 4;

const shorten = (name: string) =>
  name.length > MAX_NAME ? `${name.slice(0, MAX_NAME - 1)}…` : name;

const countText = (count: number) =>
  count === 0 ? "identical" : count === 1 ? "1 change" : `${count} changes`;

export function FamilyTree({
  comparison: { rows, names, reference: referenceName, regions, total },
  newick,
}: {
  comparison: Comparison;
  newick: string;
}) {
  const reference = rows[0]!;
  const found = rows.map((row) => regions.map((region) => changes(reference, row, region)));
  const counts = found.map((perRegion) => perRegion.flat().length);
  // Start on the first species that has something to show.
  const [picked, setPicked] = useState(() => Math.max(1, counts.findIndex((count) => count > 0)));

  const { nodes, height } = useMemo(() => layout(rootInMiddle(parseNewick(newick))), [newick]);
  const leaves = nodes.filter((node) => node.leaf !== undefined);
  const inner = nodes.filter((node) => node.leaf === undefined);
  const root = nodes[0]!;
  const way = route(
    leaves.find(({ leaf }) => leaf === picked)!,
    leaves.find(({ leaf }) => leaf === 0)!,
  );

  const row = rows[picked]!;
  const name = names[picked]!;
  const count = counts[picked]!;
  const pieces = regions.flatMap((region) => lines(region));
  const shown =
    pieces.length <= SHOW_ALL_LINES
      ? pieces
      : pieces.filter(
          ({ from, to }) => row.aligned.slice(from, to) !== reference.aligned.slice(from, to),
        );

  return (
    <>
      <StepTitle>
        Family tree{reference.species && ` of ${inSentence(reference.name)}`}
      </StepTitle>
      <div>
        <svg
          role="group"
          aria-label={`Family tree, from closest to ${referenceName}: ${leaves.map(({ leaf }) => names[leaf!]).join(", ")}`}
          viewBox={`0 0 720 ${height}`}
          className="h-auto w-full"
        >
          <g fill="none" stroke="var(--me)" strokeWidth="4" strokeLinecap="round" opacity=".55">
            <path d={`M20 ${root.y}H${root.x}`} />
            {nodes.map(
              ({ x, y, parent }) =>
                parent && <path key={`${x} ${y}`} d={`M${parent.x} ${parent.y}V${y}H${x}`} />,
            )}
          </g>
          <path
            d={way.path}
            fill="none"
            stroke="var(--ai)"
            strokeWidth="6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {inner.map((node) => (
            <circle
              key={`${node.x} ${node.y}`}
              cx={node.x}
              cy={node.y}
              r={node === way.meet ? 8 : 7}
              fill={node === way.meet ? "var(--ai)" : "var(--me)"}
            />
          ))}
          {leaves.map(({ leaf, y }) => {
            const i = leaf!;
            const text = (
              <text x={LEAF_X + 16} y={y + 7} fontSize="20" fontWeight="600" fill="var(--ink)">
                {shorten(names[i]!)}
              </text>
            );
            if (i === 0) return <g key={i}>{text}</g>;
            const on = i === picked;
            return (
              <g
                key={i}
                className="species"
                role="button"
                tabIndex={0}
                aria-pressed={on}
                aria-label={`${names[i]}, ${countText(counts[i]!)}`}
                onClick={() => setPicked(i)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    setPicked(i);
                  }
                }}
              >
                <rect
                  x={LEAF_X + 4}
                  y={y - 23}
                  width="240"
                  height="46"
                  rx="12"
                  strokeWidth="2"
                  fill={on ? "var(--ai-soft)" : "transparent"}
                  stroke={on ? "var(--ai)" : "var(--line)"}
                />
                {text}
                <text x={LEAF_X + 232} y={y + 7} textAnchor="end" fontSize="16" fill="var(--mut2)">
                  {countText(counts[i]!)}
                </text>
              </g>
            );
          })}
        </svg>

        {/* On a phone the names in the drawing are too small to tap. */}
        <div role="group" aria-label="Species" className="mt-3 flex flex-wrap gap-2 min-[761px]:hidden">
          {leaves.slice(1).map(({ leaf }) => (
            <button
              key={leaf}
              type="button"
              aria-pressed={leaf === picked}
              onClick={() => setPicked(leaf!)}
              className={`min-h-11 rounded-full border-2 px-3.5 text-[15px] font-semibold ${leaf === picked ? "border-ai bg-ai-soft" : "border-line"}`}
            >
              {names[leaf!]}
            </button>
          ))}
        </div>

        <div className="mt-3 flex flex-col gap-3 rounded-xl border border-line bg-field px-4.5 py-3.5">
          <p key={picked} aria-live="polite" className="swap font-semibold">
            {count === 0
              ? `${name}: all ${total} letters are the same`
              : `${name}: ${count} of ${total} letters changed`}
          </p>
          <ul className="sr-only">
            {regions.map((region, i) => (
              <li key={region.from}>
                {region.name || name}: {found[picked]![i]!.map(describeChange).join(", ") || "no change"}
              </li>
            ))}
          </ul>
          <div aria-hidden="true" className="flex flex-col gap-3 overflow-x-auto">
            {shown.map(({ from, to }) => {
              const above = reference.aligned.slice(from, to);
              const below = row.aligned.slice(from, to);
              return (
                <div key={from} className="flex flex-col gap-0.75">
                  <Letters name={names[0]!} letters={above} other={below} look="soft" />
                  <Letters name={name} letters={below} other={above} look="strong" />
                </div>
              );
            })}
          </div>
        </div>
        {finishedLength(reference) < fullLength(reference) && (
          <p className="mt-3 text-[15px] text-mut">
            Changes are counted in the finished protein. The tree also uses the pieces the body cuts
            off, {fullLength(reference)} letters in all.
          </p>
        )}
      </div>
    </>
  );
}
