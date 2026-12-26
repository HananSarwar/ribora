import { useState } from "react";

import { Body, Hero } from "../../components/Hero";
import { SequenceField } from "../../components/SequenceField";
import { StepTitle, Table } from "../../components/Table";
import { gcContent } from "../../lib/dna";
import { readDna } from "../../lib/fasta";

const EXAMPLE = `>Human insulin gene, start
ATGGCCCTGTGGATGCGCCTCCTGCCCCTGCTGGCGCTGCTGGCCCTCTGGGGA
>Made-up, few G and C
ATGAAATTATTAAATACAGTTATTTCAAATGAAAATATTTTACAATATGCATTA`;

/** Compare how much G and C several DNA sequences have. Runs in the browser. */
export function GcPage() {
  const [text, setText] = useState(EXAMPLE);
  const reading = readDna(text);
  return (
    <>
      <Hero
        crumbs={[
          { label: "Home", to: "/" },
          { label: "Tools", to: "/tools" },
          { label: "Compare GC content" },
        ]}
        title="Compare GC content"
        intro="G and C hold on to each other more tightly than A and T, so DNA with more of them is harder to pull apart."
        vivid
      />
      <Body>
        <div className="panel glass flex flex-col gap-6 p-6 max-[760px]:p-4">
          <SequenceField
            label="Your DNA sequences"
            rows={7}
            text={text}
            example={EXAMPLE}
            reading={reading}
            readyMessage="Answers appear as you type."
            onChange={setText}
          />
          {reading.sequences.length > 0 && (
            <>
              <StepTitle>G and C in each sequence</StepTitle>
              <Table
                label="GC content"
                head={["Name", "GC content", "Length"]}
                rows={reading.sequences.map(({ name, dna }, i) => ({
                  key: `${i} ${name}`,
                  cells: [name, <GcBar key="bar" percent={gcContent(dna)} />, `${dna.length} letters`],
                }))}
              />
            </>
          )}
        </div>
      </Body>
    </>
  );
}

function GcBar({ percent }: { percent: number }) {
  return (
    <span className="flex items-center gap-3">
      <span className="w-14 tabular-nums">{percent}%</span>
      <span aria-hidden="true" className="h-2 flex-1 overflow-hidden rounded-md bg-(--track)">
        <span className="block h-full rounded-md bg-ai-fill" style={{ width: `${percent}%` }} />
      </span>
    </span>
  );
}
