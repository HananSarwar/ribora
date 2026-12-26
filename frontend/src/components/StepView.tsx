import { type ReactNode, useState } from "react";
import { Link } from "react-router";

export type Lang = "en" | "ur";

export type StepTexts = { explain: Record<Lang, string>; why: string };

type Step<Id> = { id: Id; name: string; tool: string };

/** The steps of a project on the left, and what the chosen one found with an explanation. */
export function StepView<Id extends string>({
  steps,
  step,
  onStep,
  texts: { explain, why },
  learning,
  children,
}: {
  steps: Step<Id>[];
  step: Id;
  onStep: (step: Id) => void;
  texts: StepTexts;
  learning: boolean;
  children: ReactNode;
}) {
  const [lang, setLang] = useState<Lang>("en");
  return (
    <div className="flex flex-wrap items-start gap-7">
      <div role="group" aria-label="Steps" className="flex flex-[1_1_240px] flex-col gap-2">
        {steps.map(({ id, name, tool }) => (
          <button
            key={id}
            type="button"
            aria-pressed={id === step}
            onClick={() => onStep(id)}
            className={`flex min-h-16 items-center gap-3 rounded-xl border px-4 py-2.5 text-left leading-[1.35] ${id === step ? "fill-me border-me" : "glass border-line"}`}
          >
            <svg
              aria-hidden="true"
              className="flex-none"
              width="22"
              height="22"
              viewBox="0 0 22 22"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <circle cx="11" cy="11" r="9" />
              <path d="m7 11.5 3 3 5-6" />
            </svg>
            <span>
              <strong className="block font-semibold">{name}</strong>
              <span className="text-[15px]">{tool}</span>
            </span>
          </button>
        ))}
      </div>

      <div className="flex min-w-0 flex-[999_1_560px] flex-col gap-5 max-[760px]:flex-[1_1_100%]">
        <section className="panel glass flex flex-col gap-5 p-6 max-[760px]:p-4">{children}</section>

        <section className="flex flex-col gap-2.5 rounded-[14px] bg-ai-soft px-6 py-5.5">
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <h2 className="font-display text-[21px] leading-tight font-semibold text-ai-ink">
              What does this mean?
            </h2>
            <div
              role="group"
              aria-label="Language"
              className="flex overflow-hidden rounded-[10px] border border-ai"
            >
              {(["en", "ur"] as const).map((option) => (
                <button
                  key={option}
                  type="button"
                  aria-pressed={option === lang}
                  onClick={() => setLang(option)}
                  className={`min-h-11 px-4 text-[15px] font-semibold -outline-offset-3 ${option === lang ? "bg-ai-fill text-on-ai" : "glass text-ai-ink"}`}
                >
                  {option === "en" ? "English" : "Roman Urdu"}
                </button>
              ))}
            </div>
          </div>
          <p
            key={step + lang}
            aria-live="polite"
            className="swap max-w-[66ch] text-lg text-ai-text"
          >
            {explain[lang]}
          </p>
        </section>

        {learning && (
          <section className="flex flex-col gap-2 rounded-[14px] bg-lrn-soft px-6 py-5.5">
            <h2 className="font-display text-[21px] leading-tight font-semibold text-lrn-ink">
              Why this tool?
            </h2>
            <p className="max-w-[66ch] text-[17px] text-lrn-text">{why}</p>
            <Link
              to="/learn"
              className="flex min-h-11 items-center self-start font-semibold text-lrn-ink"
            >
              Learn this step by step
            </Link>
          </section>
        )}
      </div>
    </div>
  );
}
