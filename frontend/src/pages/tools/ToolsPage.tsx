import { useState } from "react";
import { Link } from "react-router";

import { ComingSoonTag } from "../../components/ComingSoonTag";
import { Body, Hero } from "../../components/Hero";
import { IconTile } from "../../components/IconTile";
import { DnaCalculator } from "./DnaCalculator";
import { findTools, type ToolCard } from "./tools";

export function ToolsPage() {
  const [word, setWord] = useState("");
  const tools = findTools(word);
  return (
    <>
      <Hero
        crumbs={[{ label: "Home", to: "/" }, { label: "Tools" }]}
        title="What do you want to do?"
        intro="Tools are listed by job, so you do not need to know their names."
      >
        <div className="flex max-w-105 flex-[1_1_300px] flex-col gap-1.5">
          <label htmlFor="find" className="font-semibold">
            Search tools
          </label>
          <input
            id="find"
            type="search"
            value={word}
            placeholder="tree, BLAST, 3D"
            onChange={(event) => setWord(event.target.value)}
            className="fill-solid min-h-12 w-full rounded-[10px] border border-fline px-4 text-[17px] placeholder:text-mut"
          />
        </div>
      </Hero>
      <Body>
        <div className="grid grid-cols-[repeat(auto-fill,minmax(300px,1fr))] gap-4">
          {tools.map((tool) => (
            <ToolArticle key={tool.job} {...tool} />
          ))}
        </div>
        {tools.length === 0 && (
          <p className="text-lg">
            No tool matches that word. Try “compare” or “protein”, or{" "}
            <Link to="/" className="text-me underline underline-offset-3">
              describe your task to the AI
            </Link>
            .
          </p>
        )}
        <DnaCalculator />
      </Body>
    </>
  );
}

const BUTTON = "button-outline glass min-h-11! px-3.5! text-[15px]";

function ToolArticle({ job, text, give, get, tool, icon, tint, to, question }: ToolCard) {
  return (
    <article className="panel glass flex flex-col gap-2.5 p-5.5">
      <div className="flex items-start justify-between">
        <IconTile icon={icon} tint={tint} />
        {!to && <ComingSoonTag />}
      </div>
      <h2 className="font-display text-[21px] leading-tight font-semibold">{job}</h2>
      <p className="flex-1 text-mut2">{text}</p>
      <dl className="text-[15px]">
        {[
          ["You give", give],
          ["You get", get],
          ["Tool", tool],
        ].map(([name, value]) => (
          <div key={name}>
            <dt className="inline font-bold">{name}: </dt>
            <dd className="inline">{value}</dd>
          </div>
        ))}
      </dl>
      {to && (
        <div className="flex flex-wrap gap-2">
          <Link to={to} aria-label={`${job}, do it myself`} className={BUTTON}>
            Do it myself
          </Link>
          {question && (
            <Link
              to="/"
              state={{ question }}
              aria-label={`${job}, ask AI`}
              className={`${BUTTON} border-ai! text-ai!`}
            >
              Ask AI
            </Link>
          )}
        </div>
      )}
    </article>
  );
}
