import { useState } from "react";
import { Link } from "react-router";

import { StepTitle, Table } from "../../components/Table";
import { inSentence } from "../../lib/alignment";
import { TOOL_NAMES } from "../../lib/tools";
import { Letters } from "../results/Letters";
import type { FinishedRun } from "./finishedRun";
import { isAgreed, type PairedRow, type RunComparison } from "./runs";
import type { RunNames } from "./texts";

// With more, the letters would bury the choice below them.
const MOST_SHOWN = 4;

export function ComparedRuns({
  comparison: { reference, pairs },
  first,
  own,
  names,
}: {
  comparison: RunComparison;
  first: FinishedRun;
  own: FinishedRun;
  names: RunNames;
}) {
  const different = pairs.flatMap(({ id, name, letters }) => (letters ? [{ id, name, ...letters }] : []));
  return (
    <>
      <Table
        label={`${names.first} and ${names.own}`}
        head={[`Match with ${inSentence(reference)}`, names.first, names.own]}
        rows={[
          { key: "tool", cells: ["Tool used", writeTool(first), writeTool(own)] },
          ...pairs.map((pair) => ({
            key: pair.id,
            cells: [
              pair.name,
              <Match key="first" match={pair.first} pair={pair} />,
              <Match key="own" match={pair.own} pair={pair} />,
            ],
          })),
        ]}
      />

      {different.length > 0 && (
        <section className="panel glass flex flex-col gap-3.5 p-6 max-[760px]:p-4">
          <StepTitle>Where your run is different</StepTitle>
          <div className="flex flex-col gap-5 overflow-x-auto pb-1.5">
            {different.slice(0, MOST_SHOWN).map(({ id, name, above, below }) => (
              <div key={id} className="flex flex-col gap-1.5">
                <div role="img" aria-label={`${reference}: ${above}`}>
                  <Letters name={reference} letters={above} other={above} look="strong" tiles />
                </div>
                <div role="img" aria-label={`${name}: ${below}`}>
                  <Letters name={name} letters={below} other={above} look="strong" tiles />
                </div>
              </div>
            ))}
          </div>
          <p className="text-[15px] text-mut">
            <span aria-hidden="true" className="mr-1.5 inline-block size-4 bg-diff align-[-2px]" />
            Different from {inSentence(reference)}. You see the first line with a difference.
          </p>
          <p className="max-w-[66ch]">
            A low match is not a mistake by itself. Some species and proteins changed more than
            others. If it surprises you, check that you used the right sequence.
          </p>
        </section>
      )}

      <ReportChoice first={first} own={own} names={names} />
    </>
  );
}

function writeTool({ alignment: { tool_id, tool_version } }: FinishedRun): string {
  return [TOOL_NAMES[tool_id], tool_version].filter(Boolean).join(" ");
}

function Match({ match, pair }: { match: number | null; pair: PairedRow }) {
  if (match === null) return <>Not included</>;
  if (isAgreed(pair)) return <>{match}%</>;
  return (
    <strong className="rounded-md bg-diff px-2 py-0.5 font-semibold text-on-diff">{match}%</strong>
  );
}

function ReportChoice({ first, own, names }: { first: FinishedRun; own: FinishedRun; names: RunNames }) {
  const [chosenId, setChosenId] = useState(own.project.id);
  const options = [
    { run: own, label: "Use my run", look: "border-me bg-same-spot", accent: "accent-me" },
    {
      run: first,
      label: `Use the ${inSentence(names.first)}`,
      look: "border-ai bg-ai-soft",
      accent: "accent-ai",
    },
  ];
  return (
    <>
      <fieldset className="min-w-0">
        <legend className="pb-3.5 font-display text-2xl leading-tight font-semibold">
          Which result goes in your report?
        </legend>
        <div className="grid grid-cols-[repeat(auto-fit,minmax(260px,1fr))] gap-4">
          {options.map(({ run, label, look, accent }) => (
            <label
              key={label}
              className={`flex cursor-pointer items-start gap-3.5 rounded-[14px] border-2 p-5 ${run.project.id === chosenId ? look : "glass border-line"}`}
            >
              <input
                type="radio"
                name="run"
                checked={run.project.id === chosenId}
                onChange={() => setChosenId(run.project.id)}
                className={`mt-0.75 size-5 ${accent}`}
              />
              <span>
                <strong className="block text-lg font-semibold">{label}</strong>
                <span className="text-mut2">
                  {run.alignment.result.rows.length} sequences, made with{" "}
                  {TOOL_NAMES[run.alignment.tool_id]}
                </span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      <div className="flex flex-wrap items-center gap-3">
        <Link
          to={`/projects/${chosenId}/report`}
          className="fill-me flex min-h-12 items-center rounded-[10px] px-5.5 text-[17px] font-semibold"
        >
          Continue to report
        </Link>
        <Link to={`/tools/compare?project=${own.project.id}`} className="button-outline glass">
          Change my settings and run again
        </Link>
      </div>
    </>
  );
}
