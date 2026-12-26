import { useEffect, useRef, useState } from "react";
import { useLocation } from "react-router";

import { cleanDna, gcContent, reverseComplement, translate } from "../../lib/dna";

/** Links to /tools#dna lead here. */
const ANCHOR = "dna";

function calculate(text: string): { name: string; value: string }[] {
  const dna = cleanDna(text);
  if (!dna) {
    const problem = text.trim() ? "Use only A, T, G and C" : "Type some DNA";
    return ["GC content", "Reverse complement", "Protein"].map((name) => ({ name, value: problem }));
  }
  return [
    { name: "GC content", value: `${gcContent(dna)}%` },
    { name: "Reverse complement", value: reverseComplement(dna) },
    { name: "Protein", value: translate(dna) || "Needs at least 3 letters" },
  ];
}

export function DnaCalculator() {
  const [text, setText] = useState("ATGGCCCTGTGGATGCGC");
  const { hash } = useLocation();
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (hash !== `#${ANCHOR}`) return;
    input.current!.scrollIntoView({ block: "center" });
    input.current!.focus({ preventScroll: true });
  }, [hash]);

  return (
    <section className="flex flex-col gap-4 rounded-[14px] bg-(--inf-soft) p-6.5 max-[760px]:p-4">
      <div>
        <h2 className="font-display text-2xl leading-tight font-semibold">Quick DNA calculator</h2>
        <p className="mt-1 text-mut2">
          Answers appear as you type. The protein is read from the first letter, and * is a stop.
        </p>
      </div>
      <label htmlFor={ANCHOR} className="font-semibold">
        DNA letters (A, T, G, C)
      </label>
      <input
        id={ANCHOR}
        ref={input}
        value={text}
        spellCheck={false}
        autoComplete="off"
        onChange={(event) => setText(event.target.value)}
        className="glass min-h-12 w-full rounded-[10px] border border-fline px-4 font-mono text-[17px]"
      />
      <dl
        aria-live="polite"
        className="grid grid-cols-[repeat(auto-fit,minmax(240px,1fr))] gap-4"
      >
        {calculate(text).map(({ name, value }) => (
          <div key={name} className="min-w-0">
            <dt className="text-mut2">{name}</dt>
            <dd className="font-mono text-[19px] font-medium [overflow-wrap:anywhere]">{value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
