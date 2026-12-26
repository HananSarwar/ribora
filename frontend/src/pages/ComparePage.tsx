import { type FormEvent, useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";

import { Body, Hero } from "../components/Hero";
import { api, type AlignerId, type Order } from "../lib/api";
import { read, write } from "../lib/fasta";
import { TOOL_NAMES } from "../lib/tools";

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

const SMALL_BUTTON = "button-outline glass min-h-11! text-[15px]";
const CODE = "glass rounded-lg p-3 font-mono text-[15px]";

export function ComparePage() {
  const navigate = useNavigate();
  // "Do this step myself" on the Results screen brings a project along.
  const projectId = useSearchParams()[0].get("project");
  const [text, setText] = useState(projectId ? "" : EXAMPLE);
  const [tool, setTool] = useState<AlignerId>("clustalo");
  const [order, setOrder] = useState<Order>("given");
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState<string>();

  useEffect(() => {
    if (!projectId) return;
    let current = true;
    api.items(projectId).then(
      (saved) => {
        // Keep what the user may have typed in the meantime.
        if (current) setText((typed) => typed || write(saved));
      },
      (problem: Error) => current && setError(problem.message),
    );
    return () => {
      current = false;
    };
  }, [projectId]);

  const { items, problem, fix } = read(text);

  function edit(value: string) {
    setText(value);
    setError(undefined);
  }

  async function start(event: FormEvent) {
    event.preventDefault();
    setError(undefined);
    setStarting(true);
    try {
      const project = await api.compare({ items, tool, order });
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
        <div className="flex flex-wrap items-start gap-7">
          <form
            onSubmit={start}
            className="panel glass flex min-w-0 flex-[999_1_560px] flex-col gap-5.5 p-6 max-[760px]:flex-[1_1_100%] max-[760px]:p-4"
          >
            <div className="flex flex-col gap-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label htmlFor="sequences" className="text-lg font-semibold">
                  Your sequences
                </label>
                <div className="flex gap-2">
                  <button type="button" className={SMALL_BUTTON} onClick={() => edit(EXAMPLE)}>
                    Use example
                  </button>
                  <button type="button" className={SMALL_BUTTON} onClick={() => edit("")}>
                    Clear
                  </button>
                </div>
              </div>
              <textarea
                id="sequences"
                aria-describedby="check"
                rows={11}
                spellCheck={false}
                autoCapitalize="off"
                placeholder=">Human"
                value={text}
                onChange={(event) => edit(event.target.value)}
                className={`w-full resize-y rounded-[10px] border-[1.5px] bg-field p-3.5 font-mono text-[15px] leading-normal placeholder:text-mut ${problem ? "border-bad" : "border-me"}`}
              />
              <p
                id="check"
                aria-live="polite"
                className={`font-semibold [overflow-wrap:anywhere] ${problem ? "text-bad" : "text-me"}`}
              >
                {problem ?? `${items.length} sequences found. Ready to run.`}
              </p>
              {fix && (
                <button
                  type="button"
                  onClick={() => edit(fix.text)}
                  className="fill-me min-h-10 self-start rounded-lg px-4 text-[15px] font-semibold"
                >
                  {fix.label}
                </button>
              )}
            </div>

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
            {error && (
              <p role="alert" className="font-semibold text-bad">
                {error}
              </p>
            )}
          </form>

          <aside className="flex min-w-0 flex-[1_1_280px] flex-col gap-4">
            <section className="flex flex-col gap-2 rounded-[14px] bg-same-spot p-5.5">
              <h2 className="font-display text-xl leading-tight font-semibold">
                How to write a sequence
              </h2>
              <p>Start with &gt; and a name. Put the letters on the next line.</p>
              <pre className={CODE}>{">Human\nFVNQHLCGSHLVEA"}</pre>
              <p>Or write only a UniProt ID. We get the name and the letters for you.</p>
              <pre className={CODE}>P01308</pre>
            </section>
            <section className="flex flex-col gap-3 rounded-[14px] bg-ai-soft p-5.5">
              <h2 className="font-display text-xl leading-tight font-semibold text-ai-ink">
                Not sure what to pick?
              </h2>
              <p className="text-ai-text">
                Tell the AI what you need and it will fill this in for you.
              </p>
              <Link
                to="/ask"
                className="flex min-h-12 items-center justify-center rounded-[10px] bg-ai-fill px-5.5 text-[17px] font-semibold text-on-ai"
              >
                Ask AI instead
              </Link>
            </section>
          </aside>
        </div>
      </Body>
    </>
  );
}
