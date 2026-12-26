import { type FormEvent, useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router";

import { Body, Hero } from "../../components/Hero";
import { StepTitle } from "../../components/Table";
import { TextField } from "../../components/TextField";
import { isStructureId } from "../../lib/structure/loadStructure";
import { findProteins, type FoundProtein } from "../../lib/uniprot";

const MOST_FOUND = 8;

const EXAMPLES = [
  { id: "4HHB", name: "Haemoglobin", text: "Carries oxygen in the blood." },
  { id: "P01308", name: "Insulin", text: "Keeps blood sugar in balance." },
  { id: "P42212", name: "Green fluorescent protein", text: "Makes a jellyfish glow." },
  { id: "1BNA", name: "DNA", text: "A short piece of the double helix." },
];

const GRID = "grid grid-cols-[repeat(auto-fit,minmax(230px,1fr))] gap-4";
const CARD = "panel glass flex flex-col gap-1 p-5";

/** Choose what to see in 3D: by name, by ID, or an example. */
export function FindProteinPage() {
  const navigate = useNavigate();
  const [text, setText] = useState("");
  const [searching, setSearching] = useState(false);
  const [found, setFound] = useState<FoundProtein[]>();
  const [error, setError] = useState<string>();
  const search = useRef<AbortController>(undefined);

  useEffect(() => () => search.current?.abort(), []);

  async function find(event: FormEvent) {
    event.preventDefault();
    const wanted = text.trim();
    if (isStructureId(wanted)) {
      await navigate(`/tools/3d/${wanted.toUpperCase()}`);
      return;
    }
    search.current?.abort();
    const stop = new AbortController();
    search.current = stop;
    setError(undefined);
    setSearching(true);
    try {
      const answer = await findProteins(wanted, { most: MOST_FOUND }, stop.signal);
      setFound(answer.found);
    } catch (problem) {
      if (stop.signal.aborted) return;
      setFound(undefined);
      setError((problem as Error).message);
    }
    setSearching(false);
  }

  return (
    <>
      <Hero
        crumbs={[
          { label: "Home", to: "/" },
          { label: "Tools", to: "/tools" },
          { label: "See a protein in 3D" },
        ]}
        title="See a protein in 3D"
        intro="Turn it, zoom in and colour its parts. Shapes come from the Protein Data Bank, and from AlphaFold where nobody has measured one yet."
        vivid
      />
      <Body>
        <form onSubmit={find} className="panel glass flex flex-col gap-4 p-6 max-[760px]:p-4">
          <TextField
            label="Which protein?"
            hint="Write an English name, a UniProt ID or a PDB ID."
            placeholder="human insulin, P69905 or 4HHB"
            value={text}
            onChange={setText}
          />
          <button
            type="submit"
            disabled={!text.trim() || searching}
            className={`min-h-12 self-start rounded-[10px] px-5.5 text-[17px] font-semibold ${text.trim() ? "fill-me disabled:cursor-wait disabled:opacity-70" : "cursor-not-allowed bg-(--track) text-mut"}`}
          >
            {searching ? "Searching…" : "Find protein"}
          </button>
          {error && (
            <p role="alert" className="font-semibold text-bad">
              {error}
            </p>
          )}
        </form>

        {found && (
          <section aria-live="polite" className="flex flex-col gap-3">
            <StepTitle>{found.length > 0 ? "Which one do you mean?" : "Nothing found"}</StepTitle>
            {found.length === 0 && <p>Try the English name of the protein, such as “human insulin”.</p>}
            <div className={GRID}>
              {found.map(({ accession, name, species }) => (
                <Link key={accession} to={`/tools/3d/${accession}`} className={CARD}>
                  <strong className="text-[17px] font-semibold">{name}</strong>
                  <span className="text-mut2">
                    {species}, {accession}
                  </span>
                </Link>
              ))}
            </div>
          </section>
        )}

        <section className="flex flex-col gap-3">
          <StepTitle>Or start with one of these</StepTitle>
          <div className={GRID}>
            {EXAMPLES.map(({ id, name, text: about }) => (
              <Link key={id} to={`/tools/3d/${id}`} className={CARD}>
                <strong className="text-[19px] font-semibold">{name}</strong>
                <span className="text-mut2">{about}</span>
              </Link>
            ))}
          </div>
        </section>
      </Body>
    </>
  );
}
