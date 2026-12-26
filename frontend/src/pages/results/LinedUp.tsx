import { lines } from "../../lib/alignment";
import { Letters } from "./Letters";
import { StepTitle } from "../../components/Table";
import type { Comparison } from "./comparison";

export function LinedUp({ comparison: { rows, names, reference: name, regions } }: { comparison: Comparison }) {
  const reference = rows[0]!;
  return (
    <>
      <StepTitle>Letters lined up</StepTitle>
      {regions.map((region) => (
        <section key={region.from} className="flex flex-col gap-2">
          {region.name && <h3 className="font-semibold text-mut2">{region.name}</h3>}
          <div className="flex flex-col gap-4 overflow-x-auto pb-1.5">
            {lines(region).map(({ from, to }) => (
              <div key={from} className="flex flex-col gap-1.5">
                {rows.map((row, i) => (
                  <div key={row.sequence_id} role="img" aria-label={`${names[i]}: ${row.aligned.slice(from, to)}`}>
                    <Letters
                      name={names[i]!}
                      letters={row.aligned.slice(from, to)}
                      other={reference.aligned.slice(from, to)}
                      look="strong"
                      tiles
                    />
                  </div>
                ))}
              </div>
            ))}
          </div>
        </section>
      ))}
      <p className="text-[15px] text-mut">
        <span aria-hidden="true" className="mr-1.5 inline-block size-4 bg-diff align-[-2px]" />
        Different from {name}.
      </p>
    </>
  );
}
