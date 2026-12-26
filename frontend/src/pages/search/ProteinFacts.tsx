import type { ReactNode } from "react";

import { StepTitle, Table } from "../../components/Table";
import { UniprotLink } from "../../components/UniprotLink";
import type { Protein } from "../../lib/uniprot";

// What UniProt calls the parts, in simple words.
const PART_KINDS: Record<string, string> = {
  Signal: "Address label, cut off later",
  Propeptide: "Cut off later",
  Chain: "Finished protein",
  Peptide: "Finished piece",
  Domain: "Part that folds by itself",
};

export function ProteinFacts({ protein }: { protein: Protein }) {
  const { accession, job, functionText, parts, diseases } = protein;
  return (
    <>
      <section className="panel glass flex flex-col gap-3 p-6 max-[760px]:p-4">
        <StepTitle>What it does</StepTitle>
        <p className="max-w-[75ch] text-lg">
          {job ?? "UniProt does not say what this protein does."}
        </p>
        {functionText && functionText !== job && (
          <details>
            <summary className="flex min-h-11 cursor-pointer items-center self-start font-semibold text-me">
              Read all that UniProt says
            </summary>
            <p className="max-w-[75ch] pt-1">{functionText}</p>
          </details>
        )}
        <dl className="mt-2 grid grid-cols-[repeat(auto-fit,minmax(240px,1fr))] gap-x-8 gap-y-4 border-t border-line pt-5">
          {listFacts(protein).map(([name, value]) => (
            <div key={name}>
              <dt className="text-[15px] text-mut2">{name}</dt>
              <dd className="font-semibold [overflow-wrap:anywhere]">{value}</dd>
            </div>
          ))}
        </dl>
        <p className="text-[15px] text-mut">
          From UniProt, <UniprotLink accession={accession} />
        </p>
      </section>

      {parts.length > 0 && (
        <section className="flex flex-col gap-3">
          <StepTitle>Its parts</StepTitle>
          <Table
            label="Parts of the protein"
            head={["Part", "What it is", "Letters"]}
            rows={parts.map(({ kind, name, start, end }) => ({
              key: `${kind} ${start} ${end}`,
              cells: [name, PART_KINDS[kind] ?? kind, `${start} to ${end}`],
            }))}
          />
        </section>
      )}

      {diseases.length > 0 && (
        <section className="flex flex-col gap-3">
          <StepTitle>Diseases linked to it</StepTitle>
          <div className="panel glass divide-y divide-line px-5">
            {diseases.map(({ name, text }) => (
              <details key={name}>
                <summary className="min-h-12 cursor-pointer py-3 font-semibold">{name}</summary>
                <p className="max-w-[75ch] pb-4 text-mut2">{text}</p>
              </details>
            ))}
          </div>
          <p className="text-[15px] text-mut">
            For learning only. This is not medical advice.
          </p>
        </section>
      )}
    </>
  );
}

/** Facts that UniProt knows. The others are left out. */
function listFacts(protein: Protein): [name: string, value: ReactNode][] {
  const { gene, otherGeneNames, species, scientificName, chromosome, letters } = protein;
  const facts: [string, ReactNode][] = [
    ["Species", species === scientificName ? <i>{species}</i> : <>{species} (<i>{scientificName}</i>)</>],
    ["Gene", gene && [gene, ...otherGeneNames].join(", ")],
    ["Where the gene is", chromosome],
    ["Length", `${letters} amino acids`],
    ["Where in the cell", protein.placesInCell.join(", ")],
    ["Where in the body", protein.tissues],
  ];
  return facts.filter(([, value]) => value);
}
