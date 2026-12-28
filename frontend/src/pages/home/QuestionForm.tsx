import { type FormEvent, useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router";

import { useAccount } from "../../lib/account";
import { api } from "../../lib/api";
import type { AfterLogin } from "../account/AccountForm";
import { EXAMPLES } from "./cards";

const MAX_LETTERS = 3000;

export function QuestionForm() {
  const navigate = useNavigate();
  const { account } = useAccount();
  // Set by "New task", "Change my question" and the templates.
  const { state, key } = useLocation() as { state: { question?: string } | null; key: string };
  const [question, setQuestion] = useState(state?.question ?? EXAMPLES.insulin.question);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string>();
  const field = useRef<HTMLTextAreaElement>(null);

  // `key` changes with every click, also when the same template is chosen again.
  useEffect(() => {
    if (state?.question === undefined) return;
    setQuestion(state.question);
    window.scrollTo({ top: 0, behavior: "smooth" });
    field.current?.focus({ preventScroll: true });
  }, [state, key]);

  async function send(event: FormEvent) {
    event.preventDefault();
    if (!account) {
      // Come back here with the same question.
      const next: AfterLogin = { to: "/", state: { question } };
      await navigate("/login", { state: next });
      return;
    }
    setError(undefined);
    setSending(true);
    try {
      const project = await api.ask(question);
      await navigate(`/projects/${project.id}/plan`);
    } catch (problem) {
      setError((problem as Error).message);
      setSending(false);
    }
  }

  return (
    <>
      <form onSubmit={send} className="rainbow rounded-[18px] p-1">
        <div className="question-box fill-solid flex flex-col gap-1.5 rounded-[14px] px-4.5 py-3.5">
          <label htmlFor="question" className="font-semibold">
            Your question
          </label>
          <textarea
            id="question"
            ref={field}
            rows={2}
            maxLength={MAX_LETTERS}
            placeholder={EXAMPLES.insulin.question}
            value={question}
            onChange={(event) => setQuestion(event.target.value)}
            className="w-full resize-y rounded-sm bg-transparent text-[19px] leading-[1.45] placeholder:text-mut"
          />
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="text-[15px] text-mut">Nothing runs until you approve the plan.</span>
            <button
              type="submit"
              disabled={sending || question.trim() === ""}
              className="ai-button flow-slide min-h-11 rounded-[10px] px-5.5 text-[17px] font-semibold disabled:cursor-not-allowed disabled:opacity-60"
            >
              {sending ? "Sending…" : "Make a plan with AI"}
            </button>
          </div>
        </div>
      </form>
      {error && (
        <p role="alert" className="font-semibold text-bad">
          {error}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-[15px] text-mut2">Try:</span>
        {Object.values(EXAMPLES).map((example) => (
          <button
            key={example.label}
            type="button"
            onClick={() => setQuestion(example.question)}
            className="glass min-h-11 rounded-full border border-fline px-4 text-[15px] font-medium"
          >
            {example.label}
          </button>
        ))}
      </div>
    </>
  );
}
