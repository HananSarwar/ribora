import type { ReactNode } from "react";

/** A table whose first column names the row. */
export function Table({
  label,
  head,
  rows,
}: {
  label: string;
  head: string[];
  rows: { key: string; cells: ReactNode[] }[];
}) {
  return (
    <div className="overflow-x-auto">
      <table
        aria-label={label}
        className="glass w-full min-w-140 border-separate border-spacing-0 overflow-clip rounded-xl border border-line text-left"
      >
        <thead className="bg-soft text-[15px] text-mut2">
          <tr>
            {head.map((name) => (
              <th key={name} scope="col" style={{ width: `${100 / head.length}%` }} className="px-4 py-3 font-semibold">
                {name}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map(({ key, cells: [first, ...rest] }) => (
            <tr key={key}>
              <th scope="row" className="border-t border-line px-4 py-3.5 align-top font-semibold">
                {first}
              </th>
              {rest.map((cell, i) => (
                <td key={head[i + 1]} className="border-t border-line px-4 py-3.5 align-top">
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function StepTitle({ children }: { children: ReactNode }) {
  return <h2 className="font-display text-2xl leading-tight font-semibold">{children}</h2>;
}
