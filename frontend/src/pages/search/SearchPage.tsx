import { type FormEvent, useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";

import { Body, Hero } from "../../components/Hero";
import { TextField } from "../../components/TextField";
import { UNIPROT_ID } from "../../lib/fasta";
import { findProteins, type SearchAnswer, SPECIES } from "../../lib/uniprot";
import { FoundList } from "./FoundList";

const MOST_FOUND = 25;

const EXAMPLES = [
  { name: "insulin", species: "9606", label: "Insulin in humans" },
  { name: "TP53", species: "", label: "The gene TP53" },
  { name: "hemoglobin", species: "10090", label: "Haemoglobin in mice" },
  { name: "rubisco", species: "3702", label: "Rubisco in plants" },
];

type Search = { name: string; species: string };

const toAddress = (search: Search) => `/tools/search?${new URLSearchParams(search)}`;

/** Find genes and proteins by name. The address holds the search, so Back returns to it. */
export function SearchPage() {
  const [params] = useSearchParams();
  const name = params.get("name")?.trim() ?? "";
  const species = params.get("species") ?? "";
  return (
    <>
      <Hero
        crumbs={[
          { label: "Home", to: "/" },
          { label: "Tools", to: "/tools" },
          { label: "Find a gene or protein" },
        ]}
        title="Find a gene or protein"
        intro="Look one up by name and get its sequence and facts. We search the entries of UniProt that experts have checked."
        vivid
      />
      <Body>
        {/* A new search starts both afresh. */}
        <SearchForm key={`form ${name} ${species}`} name={name} species={species} />
        {name ? (
          <Results key={`results ${name} ${species}`} name={name} species={species} />
        ) : (
          <section aria-label="Examples" className="flex flex-wrap items-center gap-2.5">
            <span className="text-mut2">Try:</span>
            {EXAMPLES.map(({ label, ...search }) => (
              <Link
                key={label}
                to={toAddress(search)}
                className="glass flex min-h-11 items-center rounded-full border border-fline px-4.5 font-semibold"
              >
                {label}
              </Link>
            ))}
          </section>
        )}
      </Body>
    </>
  );
}

function SearchForm(search: Search) {
  const navigate = useNavigate();
  const [name, setName] = useState(search.name);
  const [species, setSpecies] = useState(search.species);
  const isEmpty = !name.trim();

  function find(event: FormEvent) {
    event.preventDefault();
    const wanted = name.trim();
    void navigate(
      UNIPROT_ID.test(wanted)
        ? `/tools/search/${wanted.toUpperCase()}`
        : toAddress({ name: wanted, species }),
    );
  }

  return (
    <form
      onSubmit={find}
      className="panel glass flex flex-wrap items-start gap-4 p-6 max-[760px]:p-4"
    >
      <div className="min-w-0 flex-[3_1_280px]">
        <TextField
          label="Name"
          hint="The name of a gene or protein in English, or a UniProt ID."
          placeholder="insulin, INS or P01308"
          value={name}
          onChange={setName}
        />
      </div>
      <div className="flex min-w-0 flex-[1_1_200px] flex-col gap-1.5">
        <label htmlFor="species" className="font-semibold">
          Species
        </label>
        <select
          id="species"
          value={species}
          onChange={(event) => setSpecies(event.target.value)}
          className="fill-solid min-h-12 w-full rounded-[10px] border-[1.5px] border-fline px-3 text-[17px]"
        >
          {SPECIES.map(({ id, name: option }) => (
            <option key={id} value={id}>
              {option}
            </option>
          ))}
        </select>
      </div>
      <button
        type="submit"
        disabled={isEmpty}
        className={`min-h-12 rounded-[10px] px-6 text-[17px] font-semibold min-[761px]:mt-7.5 max-[760px]:w-full ${isEmpty ? "cursor-not-allowed bg-(--track) text-mut" : "fill-me"}`}
      >
        Find
      </button>
    </form>
  );
}

function Results({ name, species }: Search) {
  const [answer, setAnswer] = useState<SearchAnswer>();
  const [error, setError] = useState<string>();

  useEffect(() => {
    const stop = new AbortController();
    findProteins(name, { most: MOST_FOUND, species }, stop.signal).then(
      (found) => !stop.signal.aborted && setAnswer(found),
      (problem: Error) => !stop.signal.aborted && setError(problem.message),
    );
    return () => stop.abort();
  }, [name, species]);

  if (error) {
    return (
      <p role="alert" className="text-lg font-semibold text-bad">
        {error}
      </p>
    );
  }
  if (!answer) return <p role="status">Searching UniProt…</p>;
  if (answer.found.length === 0) {
    return (
      <p role="status" className="text-lg">
        Nothing found for “{name}”. Check the spelling, use the English name, or choose “Any
        species”.
      </p>
    );
  }
  return <FoundList {...answer} />;
}
