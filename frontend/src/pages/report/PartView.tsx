import type { ReactNode, Ref } from "react";

import type { Part } from "../../lib/report/document";
import { Letters } from "../results/Letters";
import { EditableText } from "./EditableText";
import { TreeFigure } from "./TreeFigure";

export function PartView({
  part,
  treeRef,
  onChange,
}: {
  part: Part;
  /** Gets the drawing of the tree, for the Word file. */
  treeRef: Ref<SVGSVGElement>;
  /** For the parts that are text. */
  onChange: (text: string) => void;
}) {
  switch (part.id) {
    case "method":
    case "results":
      return (
        <Section heading={part.heading}>
          <EditableText
            label={part.heading}
            value={part.text}
            onChange={onChange}
            className="text-[17px] leading-[1.6]"
          />
        </Section>
      );
    case "alignment":
      return (
        <Section heading={part.heading} isFigure>
          <div className="flex flex-col gap-4 overflow-x-auto pb-1.5">
            {part.blocks.map((rows, block) => (
              <div key={block} className="flex flex-col gap-1">
                {rows.map(({ name, letters, other }, i) => (
                  <div key={i} role="img" aria-label={`${name}: ${letters}`}>
                    <Letters name={name} letters={letters} other={other} look="strong" tiles />
                  </div>
                ))}
              </div>
            ))}
          </div>
        </Section>
      );
    case "tree":
      return (
        <Section heading={part.heading} isFigure>
          <TreeFigure ref={treeRef} newick={part.newick} names={part.names} />
        </Section>
      );
    case "matches":
      return (
        <Section heading={part.heading}>
          <div className="overflow-x-auto">
            <table className="w-full min-w-140 border-collapse text-left text-[15px]">
              <thead>
                <tr>
                  {part.head.map((name) => (
                    <th key={name} scope="col" className="border-b-2 border-fline px-2 py-1.5">
                      {name}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {part.rows.map((cells) => (
                  <tr key={cells.at(-1)}>
                    {cells.map((cell, i) => (
                      <td key={i} className="border-b border-line px-2 py-1.5">
                        {cell}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Section>
      );
    case "references":
      return (
        <Section heading={part.heading}>
          <ol className="list-decimal pl-5.5 leading-[1.6]">
            {part.items.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ol>
        </Section>
      );
  }
}

function Section({
  heading,
  isFigure = false,
  children,
}: {
  heading: string;
  /** Figures stay on one page. */
  isFigure?: boolean;
  children: ReactNode;
}) {
  return (
    <section className={`flex flex-col gap-2 ${isFigure ? "break-inside-avoid" : ""}`}>
      <h2
        className={`break-after-avoid leading-tight font-semibold ${isFigure ? "text-[17px]" : "font-display text-[21px]"}`}
      >
        {heading}
      </h2>
      {children}
    </section>
  );
}
