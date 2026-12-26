import { changes, inSentence } from "../../lib/alignment";
import { StepTitle, Table } from "../../components/Table";
import type { Comparison } from "./comparison";

export function Similar({ comparison: { rows, names, reference: name, regions, total } }: { comparison: Comparison }) {
  const reference = rows[0]!;
  return (
    <>
      <StepTitle>
        How similar is each one to {name}
        {reference.species && ` ${inSentence(reference.name)}`}?
      </StepTitle>
      <Table
        label={`Similarity to ${name}`}
        head={[rows.every(({ species }) => species) ? "Species" : "Name", `Match with ${name}`, "Letters that differ"]}
        rows={rows.slice(1).map((row, i) => {
          const count = regions.flatMap((region) => changes(reference, row, region)).length;
          // Round down, so that 100% always means identical.
          const match = Math.floor((100 * (total - count)) / total);
          return {
            key: row.sequence_id,
            cells: [names[i + 1], `${match}%`, `${count} of ${total}`],
          };
        })}
      />
    </>
  );
}
