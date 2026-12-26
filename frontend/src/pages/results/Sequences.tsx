import { finishedLength, fullLength } from "../../lib/alignment";
import { StepTitle, Table } from "./Table";
import type { Comparison } from "./texts";

export function Sequences({ comparison: { rows, names } }: { comparison: Comparison }) {
  const cut = rows.some((row) => finishedLength(row) < fullLength(row));
  return (
    <>
      <StepTitle>Sequences we used</StepTitle>
      <Table
        label="Sequences used"
        head={[rows.every(({ species }) => species) ? "Species" : "Name", "UniProt ID", "Length"]}
        rows={rows.map((row, i) => ({
          key: row.sequence_id,
          cells: [
            names[i],
            row.accession ? (
              <a
                href={`https://www.uniprot.org/uniprotkb/${row.accession}`}
                target="_blank"
                rel="noreferrer"
                className="text-me underline underline-offset-3"
              >
                {row.accession}
              </a>
            ) : (
              "Your own"
            ),
            `${finishedLength(row)} letters`,
          ],
        }))}
      />
      {cut && (
        <p className="text-[15px] text-mut">
          This is the finished protein. The body first makes a longer one ({fullLength(rows[0]!)}{" "}
          letters in {names[0]}) and cuts pieces off.
        </p>
      )}
    </>
  );
}
