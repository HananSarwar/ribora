import { useState } from "react";

import { StepTitle } from "../../components/Table";
import type { Protein } from "../../lib/uniprot";

const LETTERS_PER_BLOCK = 10;
const LETTERS_PER_LINE = 60;

type CopyState = "ready" | "copied" | "failed";

const COPY_LABELS: Record<CopyState, string> = {
  ready: "Copy",
  copied: "Copied",
  failed: "Copy did not work",
};

/** The letters of a protein, to read, copy or save. */
export function SequencePanel({ protein }: { protein: Protein }) {
  const { accession, name, species, sequence } = protein;
  const [copyState, setCopyState] = useState<CopyState>("ready");
  const fasta = `>${accession} ${name} (${species})\n${cut(sequence, LETTERS_PER_LINE).join("\n")}\n`;

  async function copy() {
    try {
      await navigator.clipboard.writeText(fasta);
      setCopyState("copied");
    } catch {
      // Browsers can forbid it, for example on a page without https.
      setCopyState("failed");
    }
  }

  function download() {
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob([fasta], { type: "text/plain" }));
    link.download = `${accession}.fasta`;
    link.click();
    URL.revokeObjectURL(link.href);
  }

  return (
    <section className="panel glass flex flex-col gap-4 p-6 max-[760px]:p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <StepTitle>Sequence</StepTitle>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={copy} className="button-outline glass">
            <span aria-live="polite">{COPY_LABELS[copyState]}</span>
          </button>
          <button type="button" onClick={download} className="button-outline glass">
            Download FASTA
          </button>
        </div>
      </div>
      <ol
        aria-label="Letters in groups of ten"
        className="flex max-h-90 flex-wrap gap-x-4 gap-y-1.5 overflow-y-auto font-mono text-[15px]"
      >
        {cut(sequence, LETTERS_PER_BLOCK).map((letters, i) => (
          <li key={i} className="flex flex-col">
            <span aria-hidden="true" className="text-[11px] leading-tight text-mut">
              {i * LETTERS_PER_BLOCK + 1}
            </span>
            {letters}
          </li>
        ))}
      </ol>
    </section>
  );
}

function cut(text: string, length: number): string[] {
  return text.match(new RegExp(`.{1,${length}}`, "g")) ?? [];
}
