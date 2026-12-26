import { Link } from "react-router";

const CODE = "glass rounded-lg p-3 font-mono text-[15px]";

/** Beside a SequenceField: how to write a sequence, and the way to the AI. */
export function SequenceHelp() {
  return (
    <aside className="flex min-w-0 flex-[1_1_280px] flex-col gap-4">
      <section className="flex flex-col gap-2 rounded-[14px] bg-same-spot p-5.5">
        <h2 className="font-display text-xl leading-tight font-semibold">How to write a sequence</h2>
        <p>Start with &gt; and a name. Put the letters on the next line.</p>
        <pre className={CODE}>{">Human\nFVNQHLCGSHLVEA"}</pre>
        <p>Or write only a UniProt ID. We get the name and the letters for you.</p>
        <pre className={CODE}>P01308</pre>
      </section>
      <section className="flex flex-col gap-3 rounded-[14px] bg-ai-soft p-5.5">
        <h2 className="font-display text-xl leading-tight font-semibold text-ai-ink">
          Not sure what to pick?
        </h2>
        <p className="text-ai-text">Tell the AI what you need and it will fill this in for you.</p>
        <Link
          to="/"
          className="flex min-h-12 items-center justify-center rounded-[10px] bg-ai-fill px-5.5 text-[17px] font-semibold text-on-ai"
        >
          Ask AI instead
        </Link>
      </section>
    </aside>
  );
}
