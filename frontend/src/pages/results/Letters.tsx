/**
 * One row of letters. Letters that differ from `other` stand out: strongly in
 * the species that changed, softly in the reference above it.
 */
export function Letters({
  name,
  letters,
  other,
  look,
  tiles = false,
}: {
  name: string;
  letters: string;
  other: string;
  look: "strong" | "soft";
  /** Give letters that are the same a background too. */
  tiles?: boolean;
}) {
  const same = tiles ? "bg-soft" : "";
  const changed = look === "strong" ? "bg-diff font-medium text-on-diff" : "bg-same-spot font-medium";
  return (
    <div className="flex items-center max-[760px]:flex-wrap">
      <span className="w-26 flex-none truncate pr-2 text-[15px] font-semibold max-[760px]:w-full max-[760px]:text-[13px] print:w-24 print:text-[12px]" title={name}>
        {name}
      </span>
      <span aria-hidden="true" className="flex font-mono text-base max-[760px]:text-[13px] print:text-[12px]">
        {[...letters].map((letter, i) => (
          <span
            key={i}
            className={`w-5.25 text-center leading-7.5 max-[760px]:w-2.25 max-[760px]:leading-5.5 print:w-4 print:leading-5 ${letter === other[i] ? same : changed}`}
          >
            {letter}
          </span>
        ))}
      </span>
    </div>
  );
}
