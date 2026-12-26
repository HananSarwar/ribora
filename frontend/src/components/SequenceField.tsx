import type { Reading } from "../lib/fasta";

const SMALL_BUTTON = "button-outline glass min-h-11! text-[15px]";

/** A box for sequences, which says at once what is wrong and often how to fix it. */
export function SequenceField({
  label,
  rows,
  text,
  example,
  reading,
  readyMessage,
  onChange,
}: {
  label: string;
  rows: number;
  text: string;
  example: string;
  reading: Reading;
  readyMessage: string;
  onChange: (text: string) => void;
}) {
  const { problem, fix } = reading;
  return (
    <div className="flex flex-col gap-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label htmlFor="sequences" className="text-lg font-semibold">
          {label}
        </label>
        <div className="flex gap-2">
          <button type="button" className={SMALL_BUTTON} onClick={() => onChange(example)}>
            Use example
          </button>
          <button type="button" className={SMALL_BUTTON} onClick={() => onChange("")}>
            Clear
          </button>
        </div>
      </div>
      <textarea
        id="sequences"
        aria-describedby="check"
        rows={rows}
        spellCheck={false}
        autoCapitalize="off"
        placeholder=">Human"
        value={text}
        onChange={(event) => onChange(event.target.value)}
        className={`w-full resize-y rounded-[10px] border-[1.5px] bg-field p-3.5 font-mono text-[15px] leading-normal placeholder:text-mut ${problem ? "border-bad" : "border-me"}`}
      />
      <p
        id="check"
        aria-live="polite"
        className={`font-semibold [overflow-wrap:anywhere] ${problem ? "text-bad" : "text-me"}`}
      >
        {problem ?? readyMessage}
      </p>
      {fix && (
        <button
          type="button"
          onClick={() => onChange(fix.text)}
          className="fill-me min-h-10 self-start rounded-lg px-4 text-[15px] font-semibold"
        >
          {fix.label}
        </button>
      )}
    </div>
  );
}
