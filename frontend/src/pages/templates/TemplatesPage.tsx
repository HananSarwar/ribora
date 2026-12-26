import { useState } from "react";
import { Link } from "react-router";

import { ComingSoonTag } from "../../components/ComingSoonTag";
import { FilterButtons } from "../../components/FilterButtons";
import { Body, Hero } from "../../components/Hero";
import { flowingBackground } from "../../lib/icons";
import { type Kind, type Template, TEMPLATES } from "./templates";

const ALL = "All";
const FILTERS = ([ALL, "DNA", "Protein", "Evolution"] as const).map((id) => ({ id, label: id }));

export function TemplatesPage() {
  const [chosen, setChosen] = useState<Kind | typeof ALL>(ALL);
  return (
    <>
      <Hero
        crumbs={[{ label: "Home", to: "/" }, { label: "Templates" }]}
        title="Ready templates"
        intro="Common class tasks with the steps already set. Pick one, change the names, and run it."
        vivid
      />
      <Body>
        <FilterButtons options={FILTERS} chosen={chosen} onChoose={setChosen} />
        <div className="grid grid-cols-[repeat(auto-fill,minmax(320px,1fr))] gap-4.5">
          {TEMPLATES.filter(({ kind }) => chosen === ALL || kind === chosen).map((template) => (
            <TemplateArticle key={template.name} {...template} />
          ))}
        </div>
      </Body>
    </>
  );
}

function TemplateArticle({ kind, name, text, steps, need, icon, tint, use, byHand }: Template) {
  return (
    <article className="panel glass flex flex-col overflow-hidden">
      <div
        className="flow-slide icon-tile flex items-center justify-between px-5.5 py-5"
        style={{ backgroundImage: flowingBackground(tint) }}
      >
        <svg
          aria-hidden="true"
          width="60"
          height="60"
          viewBox="0 0 36 36"
          fill="none"
          stroke={tint.line}
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d={icon} />
        </svg>
        <span className="font-semibold" style={{ color: tint.line }}>
          {kind}
        </span>
      </div>
      <div className="flex flex-1 flex-col gap-3 px-5.5 pt-5 pb-5.5">
        <h2 className="font-display text-[21px] leading-tight font-semibold">{name}</h2>
        <p className="text-mut">{text}</p>
        <ol className="flex-1 list-decimal pl-5.5">
          {steps.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
        <p className="text-[15px]">
          <strong>You need:</strong> {need}
        </p>
        <div className="flex min-h-11 flex-wrap items-center gap-2">
          {!use && <ComingSoonTag />}
          {use && (
            <Link
              {...use}
              aria-label={`Use template: ${name}`}
              className="fill-me flex min-h-11 items-center rounded-[10px] px-4.5 font-semibold"
            >
              Use template
            </Link>
          )}
          {byHand && (
            <Link
              {...byHand}
              aria-label={`Do it myself: ${name}`}
              className="button-outline glass min-h-11! px-4!"
            >
              Do it myself
            </Link>
          )}
        </div>
      </div>
    </article>
  );
}
