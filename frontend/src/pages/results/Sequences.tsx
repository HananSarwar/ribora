import { Link } from "react-router";

import { finishedLength, fullLength } from "../../lib/alignment";
import { UniprotLink } from "../../components/UniprotLink";
import { StepTitle, Table } from "../../components/Table";
import type { Comparison } from "./comparison";

export function Sequences({ comparison: { rows, names } }: { comparison: Comparison }) {
  const cut = rows.some((row) => finishedLength(row) < fullLength(row));
  return (
    <>
      <StepTitle>Sequences we used</StepTitle>
      <Table
        label="Sequences used"
        head={[rows.every(({ species }) => species) ? "Species" : "Name", "UniProt ID", "Length", "Shape"]}
        rows={rows.map((row, i) => ({
          key: row.sequence_id,
          cells: [
            names[i],
            row.accession ? (
              <UniprotLink accession={row.accession} />
            ) : (
              "Your own"
            ),
            `${finishedLength(row)} letters`,
            row.accession && (
              <Link
                to={`/tools/3d/${row.accession}`}
                aria-label={`See ${names[i]} in 3D`}
                className="text-me underline underline-offset-3"
              >
                See in 3D
              </Link>
            ),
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
