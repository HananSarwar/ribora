import { type FormEvent, useState } from "react";
import { useNavigate } from "react-router";

import { Body, Hero } from "../components/Hero";
import { SequenceField } from "../components/SequenceField";
import { SequenceHelp } from "../components/SequenceHelp";
import { api } from "../lib/api";
import { read } from "../lib/fasta";
import { useSequenceText } from "../lib/useSequenceText";

// The B chain of guinea pig insulin.
const EXAMPLE = ">Unknown\nFVSRHLCGSNLVETLYSVCQDDGFFYIPKD";

/** Find proteins that look like one sequence, with BLAST. */
export function SimilarPage() {
  const navigate = useNavigate();
  const { text, setText, error: loadError } = useSequenceText(EXAMPLE);
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState<string>();
  const reading = read(text, { fewest: 1, most: 1 });

  async function start(event: FormEvent) {
    event.preventDefault();
    setError(undefined);
    setStarting(true);
    try {
      const project = await api.search(reading.items[0]!);
      await navigate(`/projects/${project.id}/running`);
    } catch (failure) {
      setError((failure as Error).message);
      setStarting(false);
    }
  }

  const problem = error ?? loadError;
  return (
    <>
      <Hero
        crumbs={[
          { label: "Home", to: "/" },
          { label: "Tools", to: "/tools" },
          { label: "Find similar sequences" },
        ]}
        title="Find similar sequences"
        intro="Have a sequence but do not know what it is? Start here. BLAST looks for matches in more than 570,000 proteins that experts checked."
        vivid
      />
      <Body>
        <div className="flex flex-wrap items-start gap-7">
          <form
            onSubmit={start}
            className="panel glass flex min-w-0 flex-[999_1_560px] flex-col gap-5.5 p-6 max-[760px]:flex-[1_1_100%] max-[760px]:p-4"
          >
            <SequenceField
              label="Your sequence"
              rows={7}
              text={text}
              example={EXAMPLE}
              reading={reading}
              readyMessage="Ready to search."
              onChange={(value) => {
                setText(value);
                setError(undefined);
              }}
            />
            <p className="text-[15px] text-mut">
              Protein letters work best. DNA and RNA are translated into protein first.
            </p>
            <button
              type="submit"
              disabled={reading.problem !== undefined || starting}
              className={`min-h-12 self-start rounded-[10px] px-5.5 text-[17px] font-semibold ${reading.problem ? "cursor-not-allowed bg-(--track) text-mut" : "fill-me disabled:cursor-wait disabled:opacity-70"}`}
            >
              {starting ? "Starting…" : "Find matches"}
            </button>
            {problem && (
              <p role="alert" className="font-semibold text-bad">
                {problem}
              </p>
            )}
          </form>
          <SequenceHelp />
        </div>
      </Body>
    </>
  );
}
