import { useEffect, useRef, useState } from "react";
import { Link } from "react-router";

import cell from "../../assets/cell.webp";
import { Body, Hero } from "../../components/Hero";
import { LanguageButtons } from "../../components/LanguageButtons";
import type { Lang } from "../../components/StepView";
import { countRight, LESSON, loadAnswers, saveAnswers } from "./lesson";
import { QuickCheck } from "./QuickCheck";

const UI_TEXTS = {
  en: { step: "Step", of: "of", correct: "checks correct", done: "Done", why: "Why", word: "New word" },
  ur: { step: "Step", of: "/", correct: "jawab sahi", done: "Ho gaya", why: "Kyun", word: "Naya lafz" },
};

/** How a family tree is made, one step at a time. */
export function LessonPage() {
  const [current, setCurrent] = useState(0);
  const [answers, setAnswers] = useState(loadAnswers);
  const [lang, setLang] = useState<Lang>("en");
  const text = useRef<HTMLDivElement>(null);
  const ui = UI_TEXTS[lang];
  const step = LESSON[current]!;
  const rightCount = countRight(answers);

  /** Next and Back lie below the text, so bring the start of the other step into view. */
  function goTo(next: number) {
    setCurrent(next);
    text.current?.scrollIntoView();
  }

  useEffect(() => saveAnswers(answers), [answers]);

  return (
    <>
      <Hero
        crumbs={[
          { label: "Home", to: "/" },
          { label: "Learn", to: "/learn" },
          { label: "How a family tree is made" },
        ]}
        title="How a family tree is made"
        intro="Go through the insulin example one step at a time, and see why each tool is used."
        vivid
      />
      <Body>
        <div className="flex flex-col gap-2.5">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 font-semibold">
            <span>
              {ui.step} {current + 1} {ui.of} {LESSON.length}
            </span>
            <LanguageButtons lang={lang} onPick={setLang} />
            <span aria-live="polite" className="ml-auto">
              {rightCount} {ui.of} {LESSON.length} {ui.correct}
            </span>
          </div>
          <div
            role="progressbar"
            aria-label="Lesson progress"
            aria-valuemin={0}
            aria-valuemax={LESSON.length}
            aria-valuenow={rightCount}
            className="h-3.5 overflow-hidden rounded-full bg-(--track)"
          >
            <div
              className="rainbow h-full rounded-full transition-[width] duration-500"
              style={{ width: `${Math.max(4, (100 * rightCount) / LESSON.length)}%` }}
            />
          </div>
        </div>

        <div className="flex flex-wrap items-start gap-7">
          <div className="flex flex-[1_1_240px] flex-col gap-2">
            <div role="group" aria-label="Lesson steps" className="flex flex-col gap-2">
              {LESSON.map(({ title, right }, i) => (
                <button
                  key={title.en}
                  type="button"
                  aria-pressed={i === current}
                  onClick={() => setCurrent(i)}
                  className={`flex min-h-15 items-center justify-between gap-2.5 rounded-xl border px-4 py-2.5 text-left font-semibold ${i === current ? "fill-me border-me" : "glass border-line"}`}
                >
                  {i + 1}. {title[lang]}
                  {answers[i] === right && <span className="text-[15px] font-medium">{ui.done}</span>}
                </button>
              ))}
            </div>
            <Link to="/learn/cell" className="panel glass mt-3 flex items-center gap-3.5 px-4 py-3.5">
              <img src={cell} alt="" width={56} height={56} />
              <span className="leading-[1.35]">
                <strong className="block font-semibold">Cell explorer</strong>
                <span className="text-[15px] text-mut">Turn a 3D cell and learn its parts</span>
              </span>
            </Link>
          </div>

          <div
            key={current}
            ref={text}
            className="swap flex scroll-mt-24 min-w-0 flex-[999_1_560px] flex-col gap-4.5 max-[760px]:flex-[1_1_100%]"
          >
            <section className="panel glass flex flex-col gap-2.5 p-6 max-[760px]:p-4">
              <h2 className="font-display text-[27px] leading-tight font-semibold">
                {step.title[lang]}
              </h2>
              <p className="max-w-[62ch] text-lg">{step.what[lang]}</p>
            </section>
            <div className="grid grid-cols-[repeat(auto-fit,minmax(260px,1fr))] gap-4.5">
              <section className="rounded-[14px] bg-lrn-soft p-5.5">
                <h3 className="mb-1.5 text-lg font-semibold text-lrn-ink">
                  {ui.why} {step.tool}?
                </h3>
                <p className="text-lrn-text">{step.why[lang]}</p>
              </section>
              <section className="rounded-[14px] bg-(--inf-soft) p-5.5">
                <h3 className="mb-1.5 text-lg font-semibold">
                  {ui.word}: {step.word.name}
                </h3>
                <p>{step.word.meaning[lang]}</p>
              </section>
            </div>
            <QuickCheck
              step={step}
              lang={lang}
              picked={answers[current]!}
              onPick={(answer) => setAnswers(answers.with(current, answer))}
            />
            <div className="flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                disabled={current === 0}
                onClick={() => goTo(current - 1)}
                className="button-outline glass disabled:cursor-default disabled:opacity-45"
              >
                Back
              </button>
              {current < LESSON.length - 1 ? (
                <button
                  type="button"
                  onClick={() => goTo(current + 1)}
                  className="fill-me min-h-12 rounded-[10px] px-5.5 text-[17px] font-semibold"
                >
                  Next step
                </button>
              ) : (
                <Link
                  to="/templates"
                  className="fill-me flex min-h-12 items-center rounded-[10px] px-5.5 text-[17px] font-semibold"
                >
                  Try it with a template
                </Link>
              )}
            </div>
          </div>
        </div>
      </Body>
    </>
  );
}
