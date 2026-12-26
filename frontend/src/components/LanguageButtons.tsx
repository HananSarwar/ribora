import type { Lang } from "./StepView";

/** Two small buttons, for the language of the texts next to them. */
export function LanguageButtons({ lang, onPick }: { lang: Lang; onPick: (lang: Lang) => void }) {
  const options = [
    { id: "en", name: "EN", full: "English" },
    { id: "ur", name: "UR", full: "Roman Urdu" },
  ] as const;
  return (
    <div
      role="group"
      aria-label="Language"
      className="flex flex-none overflow-hidden rounded-lg border border-fline"
    >
      {options.map(({ id, name, full }) => (
        <button
          key={id}
          type="button"
          aria-label={full}
          title={full}
          aria-pressed={id === lang}
          onClick={() => onPick(id)}
          className={`min-h-8 px-2.5 text-sm font-semibold -outline-offset-3 max-[760px]:min-h-11 max-[760px]:px-4 ${id === lang ? "bg-ai-fill text-on-ai" : "glass"}`}
        >
          {name}
        </button>
      ))}
    </div>
  );
}
