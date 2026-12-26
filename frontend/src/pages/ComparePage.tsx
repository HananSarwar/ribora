import { type FormEvent, useState } from "react";
import { useNavigate } from "react-router";

import { Body, Hero } from "../components/Hero";
import { SequenceField } from "../components/SequenceField";
import { SequenceHelp } from "../components/SequenceHelp";
import { api, type AlignerId, type Order } from "../lib/api";
import { read } from "../lib/fasta";
import { TOOL_NAMES } from "../lib/tools";
import { useSequenceText } from "../lib/useSequenceText";

// The B chain of insulin.
const EXAMPLE = `>Human
FVNQHLCGSHLVEALYLVCGERGFFYTPKT
>Chimpanzee
FVNQHLCGSHLVEALYLVCGERGFFYTPKT
>Pig
FVNQHLCGSHLVEALYLVCGERGFFYTPKA
>Cow
FVNQHLCGSHLVEALYLVCGERGFFYTPKA
>Mouse
FVKQHLCGSHLVEALYLVCGERGFFYTPMS
>Guinea_pig
FVSRHLCGSNLVETLYSVCQDDGFFYIPKD`;

const ALIGNERS: { id: AlignerId; text: string }[] = [
  { id: "clustalo", text: "Good first choice for class work" },
  { id: "mafft", text: "Fast, also good for many sequences" },
];

export function ComparePage() {
  const navigate = useNavigate();
  // "Do this step myself" on the Results screen brings a project along.
  const { text, setText, error: loadError, projectId } = useSequenceText(EXAMPLE);
  const [tool, setTool] = useState<AlignerId>("clustalo");
  const [order, setOrder] = useState<Order>("given");
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState<string>();

  const reading = read(text, { fewest: 2, most: 20 });
  const { items, problem } = reading;
  const shownError = error ?? loadError;

  function edit(value: string) {
    setText(value);
    setError(undefined);
  }

  async function start(event: FormEvent) {
    event.preventDefault();
    setError(undefined);
    setStarting(true);
    try {
      const project = await api.compare({
        items,
        tool,
        order,
        repeats_id: projectId ?? undefined,
      });
      await navigate(`/projects/${project.id}/running`);
    } catch (failure) {
      setError((failure as Error).message);
      setStarting(false);
    }
  }

  return (
    <>
      <Hero
        crumbs={[
          { label: "Home", to: "/" },
          { label: "Tools", to: "/tools" },
          { label: "Compare sequences" },
        ]}
        title="Compare sequences"
        intro="Paste two or more sequences. We line them up so you can see what is the same and what changed."
        vivid
      />
      <Body>
        {projectId && (
          <p className="max-w-[75ch] rounded-[14px] bg-lrn-soft px-6 py-4 text-lg text-lrn-text">
            Now it is your turn. Do the task again: keep the sequences or change them, and choose a
            tool. Then you can compare your results with the first run.
          </p>
        )}
        <div className="flex flex-wrap items-start gap-7">
          <form
            onSubmit={start}
            className="panel glass flex min-w-0 flex-[999_1_560px] flex-col gap-5.5 p-6 max-[760px]:flex-[1_1_100%] max-[760px]:p-4"
          >
            <SequenceField
              label="Your sequences"
              rows={11}
              text={text}
              example={EXAMPLE}
              reading={reading}
              readyMessage={`${items.length} sequences found. Ready to run.`}
              onChange={edit}
            />

            <fieldset className="min-w-0">
              <legend className="pb-2.5 text-lg font-semibold">Tool</legend>
              <div className="grid grid-cols-[repeat(auto-fit,minmax(220px,1fr))] gap-3">
                {ALIGNERS.map(({ id, text: about }) => (
                  <label
                    key={id}
                    className={`flex cursor-pointer items-start gap-3 rounded-xl border-2 px-4 py-3.5 ${id === tool ? "border-me bg-same-spot" : "glass border-line"}`}
                  >
                    <input
                      type="radio"
                      name="tool"
                      checked={id === tool}
                      onChange={() => setTool(id)}
                      className="mt-0.5 size-5 accent-me"
                    />
                    <span>
                      <strong className="block font-semibold">{TOOL_NAMES[id]}</strong>
                      <span className="text-[15px] text-mut2">{about}</span>
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>

            <details>
              <summary className="flex min-h-11 cursor-pointer items-center font-semibold text-me">
                More settings (you can skip this)
              </summary>
              <div className="flex flex-col gap-2 pt-2">
                <label htmlFor="order">Order of sequences in the result</label>
                <select
                  id="order"
                  value={order}
                  onChange={(event) => setOrder(event.target.value as Order)}
                  className="fill-solid min-h-11 max-w-80 rounded-[10px] border border-fline px-3"
                >
                  <option value="given">Same as I pasted</option>
                  <option value="similar">Most like the first one on top</option>
                </select>
                <p className="text-[15px] text-mut">
                  The first sequence stays on top. We compare the others with it.
                </p>
              </div>
            </details>

            <button
              type="submit"
              disabled={problem !== undefined || starting}
              className={`min-h-12 self-start rounded-[10px] px-5.5 text-[17px] font-semibold ${problem ? "cursor-not-allowed bg-(--track) text-mut" : "fill-me disabled:cursor-wait disabled:opacity-70"}`}
            >
              {starting ? "Starting…" : "Line them up"}
            </button>
            {shownError && (
              <p role="alert" className="font-semibold text-bad">
                {shownError}
              </p>
            )}
          </form>

          <SequenceHelp />
        </div>
      </Body>
    </>
  );
}
