import { useMemo, useRef, useState } from "react";
import { Link } from "react-router";

import { Body, Breadcrumb, HeroBackground } from "../../components/Hero";
import type { Lang } from "../../components/StepView";
import { StepTitle, Table } from "../../components/Table";
import type { Part, Structure } from "../../lib/structure/structure";
import { describe, writeSize } from "../../lib/structure/texts";
import { chainColours } from "./colours";
import { ProteinStage, type StageHandle } from "./ProteinStage";

// The largest machines of a cell have more than fifty parts.
const MOST_BUTTONS = 12;

const ALL_PARTS_DOT = "conic-gradient(#2BC4FF,#9A76FF,#FF4662,#FFC83D,#1FE0A8,#2BC4FF)";

export function StructureView({ structure }: { structure: Structure }) {
  const { title, parts, source, isPredicted } = structure;
  const [picked, setPicked] = useState<Part | null>(null);
  const [lang, setLang] = useState<Lang>("en");
  const stage = useRef<StageHandle>(null);
  const colours = useMemo(() => chainColours(structure), [structure]);
  const buttons = [
    { part: null, name: "All", dot: ALL_PARTS_DOT },
    ...parts.slice(0, MOST_BUTTONS).map((part) => ({
      part,
      name: part.name,
      dot: splitDot(part.chains.slice(0, 2).map((chain) => colours.get(chain)!)),
    })),
  ];

  function savePicture() {
    const picture = stage.current?.takePicture();
    if (!picture) return;
    const link = document.createElement("a");
    link.href = picture;
    link.download = `${source.name}.png`;
    link.click();
  }

  return (
    <>
      <div className="relative overflow-hidden">
        <HeroBackground />
        <div className="enter relative mx-auto flex min-h-[clamp(350px,calc(100vh-73px),640px)] max-w-300 flex-col gap-1.5 px-10 pt-2 pb-17 max-[760px]:px-5">
          <Breadcrumb
            crumbs={[
              { label: "Home", to: "/" },
              { label: "Tools", to: "/tools" },
              { label: "See a protein in 3D", to: "/tools/3d" },
              { label: source.name },
            ]}
          />
          <div className="flex flex-1 flex-wrap items-center gap-x-12 gap-y-4">
            <div className="flex min-w-0 flex-[1_1_400px] flex-col gap-4.5 min-[1000px]:max-w-110">
              <div className="flex flex-wrap items-center gap-x-3.5 gap-y-2">
                <h1 className="font-display text-4xl leading-[1.12] font-bold [overflow-wrap:anywhere]">
                  {picked?.name ?? title}
                </h1>
                <LanguageButtons lang={lang} onPick={setLang} />
              </div>
              <p
                key={(picked?.id ?? "all") + lang}
                aria-live="polite"
                className="swap min-h-7 text-lg leading-[1.45] text-mut2"
              >
                {describe(structure, picked)[lang]}
              </p>
              {parts.length > 1 && (
                <div role="group" aria-label="Parts" className="flex flex-wrap gap-2">
                  {buttons.map(({ part, name, dot }) => {
                    const on = part === picked;
                    return (
                      <button
                        key={part?.id ?? "all"}
                        type="button"
                        aria-pressed={on}
                        onClick={() => setPicked(part)}
                        className={`flex min-h-9 items-center gap-2 rounded-[18px] border px-3 text-left text-[15px] font-semibold max-[760px]:min-h-11 ${on ? "border-ink bg-ink text-(--bg)" : "glass border-fline"}`}
                      >
                        <span
                          aria-hidden="true"
                          className="size-3 flex-none rounded-full"
                          style={{ background: dot }}
                        />
                        {name}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
            <ProteinStage ref={stage} structure={structure} picked={picked} />
          </div>
        </div>
      </div>

      <Body>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <StepTitle>Parts</StepTitle>
          <div className="flex flex-wrap gap-2">
            <Link to="/tools/3d" className="button-outline glass">
              Find another protein
            </Link>
            <button
              type="button"
              onClick={savePicture}
              className="fill-me min-h-12 rounded-[10px] px-5 font-semibold"
            >
              Save as picture
            </button>
          </div>
        </div>
        <Table
          label={`Parts of ${title}`}
          head={["Part", "How many", "Size of each", "Job"]}
          rows={parts.map((part) => ({
            key: part.id,
            cells: [
              part.name,
              part.chains.length,
              writeSize(part),
              part.job ?? (part.kind === "protein" ? "UniProt does not say" : "–"),
            ],
          }))}
        />
        <p className="text-[15px] text-mut">
          <a
            href={source.url}
            target="_blank"
            rel="noreferrer"
            className="text-me underline underline-offset-3"
          >
            {source.name}
          </a>
          , {source.details}. What each protein does is from UniProt.
          {!isPredicted &&
            " The numbers count what is in this file. In the body, the protein can have more or fewer copies."}
        </p>
      </Body>
    </>
  );
}

function LanguageButtons({ lang, onPick }: { lang: Lang; onPick: (lang: Lang) => void }) {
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

/** One colour, or two halves for a part with two chains. */
function splitDot([left, right = left]: string[]): string {
  return `linear-gradient(90deg, ${left} 50%, ${right} 50%)`;
}
