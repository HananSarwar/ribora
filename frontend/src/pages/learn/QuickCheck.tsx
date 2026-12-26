import type { Lang } from "../../components/StepView";
import type { LessonStep } from "./lesson";

const UI_TEXTS = {
  en: {
    title: "Quick check",
    pick: "Pick one answer.",
    right: "Correct.",
    wrong: "Not this one. Read the two boxes above and try again.",
  },
  ur: {
    title: "Chota sawal",
    pick: "Aik jawab chunein.",
    right: "Sahi jawab.",
    wrong: "Yeh nahi. Oopar ke do boxes parhein aur dobara koshish karein.",
  },
};

/** A question about one step. */
export function QuickCheck({
  step: { question, answers, right },
  lang,
  picked,
  onPick,
}: {
  step: LessonStep;
  lang: Lang;
  picked: number | null;
  onPick: (answer: number) => void;
}) {
  const ui = UI_TEXTS[lang];
  const isRight = picked === right;
  const feedback = picked === null ? ui.pick : isRight ? ui.right : ui.wrong;
  const tone = picked === null ? "text-mut" : isRight ? "text-me" : "text-bad";
  return (
    <section className="panel glass flex flex-col gap-3 p-6 max-[760px]:p-4">
      <h3 className="text-[19px] font-semibold">
        {ui.title}: {question[lang]}
      </h3>
      {answers.map((answer, i) => {
        const pickedLook = isRight ? "border-me bg-same-spot" : "border-bad bg-soft";
        return (
          <button
            key={answer.en}
            type="button"
            aria-pressed={i === picked}
            onClick={() => onPick(i)}
            className={`min-h-12 rounded-[10px] border-2 px-4 py-2.5 text-left text-[17px] ${i === picked ? pickedLook : "glass border-line"}`}
          >
            {answer[lang]}
          </button>
        );
      })}
      <p aria-live="polite" className={`min-h-6 font-semibold ${tone}`}>
        {feedback}
      </p>
    </section>
  );
}
