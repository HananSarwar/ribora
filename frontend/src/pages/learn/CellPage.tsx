import { useRef, useState } from "react";
import { Link } from "react-router";

import { Body, Breadcrumb, HeroBackground } from "../../components/Hero";
import { LanguageButtons } from "../../components/LanguageButtons";
import type { Lang } from "../../components/StepView";
import { CELL_PARTS, type CellPart, type PartId, QUIZ } from "./cell";
import { type CellHandle, CellStage, type Spot } from "./CellStage";
import { angleTo } from "./turning";

type Mode = "explore" | "quiz";

type QuizState = {
  question: number;
  picked: PartId | null;
  hasMissed: boolean;
  /** Questions that were right at the first try. */
  score: number;
};

const QUIZ_START: QuizState = { question: 0, picked: null, hasMissed: false, score: 0 };

const HIDDEN_COLOUR = "#5B7BD8";
const RIGHT_COLOUR = "#1FBF7A";
const WRONG_COLOUR = "#E5532D";

const findPart = (id: PartId) => CELL_PARTS.find((part) => part.id === id)!;

/** A cell to turn around: explore its parts, or find them in a quiz. */
export function CellPage() {
  const stage = useRef<CellHandle>(null);
  const [mode, setMode] = useState<Mode>("explore");
  const [lang, setLang] = useState<Lang>("en");
  const [shown, setShown] = useState<CellPart>(findPart("nucleus"));
  const [quiz, setQuiz] = useState(QUIZ_START);
  const right = QUIZ[quiz.question]?.right;

  function answer(picked: PartId) {
    // After the last question, or a right answer, there is nothing to pick.
    if (!right || quiz.picked === right) return;
    const isRight = picked === right;
    setQuiz({
      ...quiz,
      picked,
      hasMissed: quiz.hasMissed || !isRight,
      score: quiz.score + (isRight && !quiz.hasMissed ? 1 : 0),
    });
  }

  const spots = CELL_PARTS.map((part, i): Spot => {
    const { id, name, colour } = part;
    if (mode === "explore") {
      const onPick = () => setShown(part);
      return { id, label: name, tip: name, colour, isOn: part === shown, onPick };
    }
    const isOn = id === quiz.picked;
    const pickedColour = id === right ? RIGHT_COLOUR : WRONG_COLOUR;
    return {
      id,
      // Names would give the answer away.
      label: `Spot ${i + 1}`,
      tip: null,
      colour: isOn ? pickedColour : HIDDEN_COLOUR,
      isOn,
      onPick: () => answer(id),
    };
  });

  return (
    <>
      <div className="relative overflow-hidden">
        <HeroBackground />
        <div className="enter relative mx-auto flex min-h-[clamp(350px,calc(100vh-73px),640px)] max-w-300 flex-col gap-1.5 px-10 pt-2 pb-17 max-[760px]:px-5">
          <Breadcrumb
            crumbs={[
              { label: "Home", to: "/" },
              { label: "Learn", to: "/learn" },
              { label: "Cell explorer" },
            ]}
          />
          <div className="flex flex-1 flex-wrap items-center gap-x-12 gap-y-4">
            <div className="flex min-w-0 flex-[1_1_400px] flex-col gap-4.5 max-[760px]:flex-[1_1_100%] min-[1000px]:max-w-110">
              <div className="flex items-center gap-2.5">
                <ModeButtons
                  mode={mode}
                  onPick={(picked) => {
                    setMode(picked);
                    setQuiz(QUIZ_START);
                  }}
                />
                <LanguageButtons lang={lang} onPick={setLang} />
              </div>
              {mode === "explore" ? (
                <PartText
                  shown={shown}
                  lang={lang}
                  onShow={(part) => {
                    setShown(part);
                    stage.current?.turnTo(angleTo(part.place));
                  }}
                />
              ) : (
                <QuizText
                  quiz={quiz}
                  lang={lang}
                  onNext={() => setQuiz({ ...QUIZ_START, question: quiz.question + 1, score: quiz.score })}
                  onRestart={() => setQuiz(QUIZ_START)}
                />
              )}
            </div>
            <CellStage ref={stage} spots={spots} />
          </div>
        </div>
      </div>
      <Body>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="max-w-[60ch] text-mut2">
            Colours are for learning. Real cells are mostly see-through.
          </p>
          <Link to="/learn" className="button-outline glass">
            Back to lessons
          </Link>
        </div>
      </Body>
    </>
  );
}

function ModeButtons({ mode, onPick }: { mode: Mode; onPick: (mode: Mode) => void }) {
  return (
    <div role="group" aria-label="Mode" className="flex overflow-hidden rounded-lg border border-fline">
      {(["explore", "quiz"] as const).map((option) => (
        <button
          key={option}
          type="button"
          aria-pressed={option === mode}
          onClick={() => onPick(option)}
          className={`min-h-9 px-3.5 text-[15px] font-semibold -outline-offset-3 max-[760px]:min-h-11 ${option === mode ? "bg-ink text-(--bg)" : "glass"}`}
        >
          {option === "explore" ? "Explore" : "Quiz"}
        </button>
      ))}
    </div>
  );
}

const TITLE = "font-display text-4xl leading-[1.12] font-bold";

function PartText({
  shown,
  lang,
  onShow,
}: {
  shown: CellPart;
  lang: Lang;
  onShow: (part: CellPart) => void;
}) {
  return (
    <>
      <h1 className={TITLE}>{shown.name}</h1>
      <p
        key={shown.id + lang}
        aria-live="polite"
        className="swap min-h-7 text-lg leading-[1.45] text-mut2"
      >
        {shown.text[lang]}
      </p>
      <div role="group" aria-label="Parts of the cell" className="-ml-2 flex flex-wrap gap-0.5">
        {CELL_PARTS.map((part) => (
          <button
            key={part.id}
            type="button"
            aria-label={part.name}
            title={part.name}
            aria-pressed={part === shown}
            onClick={() => onShow(part)}
            className="flex size-10 items-center justify-center rounded-full max-[760px]:size-11"
          >
            <span
              aria-hidden="true"
              className={`size-5.5 rounded-full border-3 border-(--bg) ${part === shown ? "ring-2 ring-ink" : ""}`}
              style={{ background: part.colour }}
            />
          </button>
        ))}
      </div>
    </>
  );
}

const QUIZ_TEXTS = {
  en: { click: "Click it on the cell.", right: "Correct", wrong: "Try again. That is this part" },
  ur: { click: "Cell par us hisse ko dabayein.", right: "Sahi jawab", wrong: "Dobara koshish karein. Yeh hai" },
};

function QuizText({
  quiz: { question, picked, score },
  lang,
  onNext,
  onRestart,
}: {
  quiz: QuizState;
  lang: Lang;
  onNext: () => void;
  onRestart: () => void;
}) {
  const asked = QUIZ[question];
  if (!asked) {
    return (
      <>
        <p className="text-[15px] text-mut">Finished</p>
        <h1 className={TITLE}>
          {score} of {QUIZ.length} right first time
        </h1>
        <NextButton label="Start again" onClick={onRestart} />
      </>
    );
  }

  const ui = QUIZ_TEXTS[lang];
  const isRight = picked === asked.right;
  const tone = picked === null ? "text-mut" : isRight ? "text-me" : "text-bad";
  const feedback =
    picked === null ? ui.click : `${isRight ? ui.right : ui.wrong}: ${findPart(picked).name}.`;
  return (
    <>
      <div className="flex flex-col gap-1.5">
        <p className="text-[15px] text-mut">
          {question + 1} of {QUIZ.length}
        </p>
        <h1 key={question} className={`swap ${TITLE}`}>
          {asked.question[lang]}
        </h1>
      </div>
      <p aria-live="polite" className={`min-h-7 text-lg font-semibold ${tone}`}>
        {feedback}
      </p>
      {/* Keeps its room, so that the cell does not jump. */}
      <div className="min-h-12">
        {isRight && (
          <NextButton label={question === QUIZ.length - 1 ? "See score" : "Next"} onClick={onNext} />
        )}
      </div>
    </>
  );
}

function NextButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="fill-me min-h-12 self-start rounded-[10px] px-5 font-semibold"
    >
      {label}
    </button>
  );
}
