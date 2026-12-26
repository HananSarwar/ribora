import { useState } from "react";
import { Link, useNavigate } from "react-router";

import { StepTitle } from "../../components/Table";
import { UniprotLink } from "../../components/UniprotLink";
import { api, type Matches } from "../../lib/api";
import {
  choiceProblem,
  firstChoice,
  toCompare,
  verdict,
  writeEvalue,
  writeIdentity,
} from "../../lib/matches";

const HEAD = ["Species", "Protein", "Match", "Covered", "E-value", "UniProt ID"];
const ROWS_AT_FIRST = 10;
const CELL = "border-t border-line px-3 py-2.5";

/** The matches, from which the user can choose some to compare. */
export function MatchTable({ projectId, matches }: { projectId: string; matches: Matches }) {
  const navigate = useNavigate();
  const { hits, query } = matches;
  const [chosen, setChosen] = useState(() => new Set(firstChoice(matches)));
  const [showAll, setShowAll] = useState(false);
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState<string>();
  const problem = choiceProblem(matches, chosen.size);

  function flip(accession: string) {
    const next = new Set(chosen);
    if (!next.delete(accession)) next.add(accession);
    setChosen(next);
  }

  async function compare() {
    setError(undefined);
    setStarting(true);
    try {
      const [searched] = await api.items(projectId);
      // In the order of the table, not of the clicks.
      const accessions = hits.map((hit) => hit.accession).filter((one) => chosen.has(one));
      const project = await api.compare({ items: toCompare(matches, searched!, accessions) });
      await navigate(`/projects/${project.id}/running`);
    } catch (failure) {
      setError((failure as Error).message);
      setStarting(false);
    }
  }

  const again = (
    <Link to={`/tools/similar?project=${projectId}`} className="button-outline glass">
      Search with another sequence
    </Link>
  );
  if (hits.length === 0) {
    return (
      <>
        <StepTitle>{verdict(matches)}</StepTitle>
        <div className="flex">{again}</div>
      </>
    );
  }
  return (
    <>
      <StepTitle>{verdict(matches)}</StepTitle>
      <div className="overflow-x-auto">
        <table
          aria-label="Similar proteins"
          className="glass w-full min-w-170 border-separate border-spacing-0 overflow-clip rounded-xl border border-line text-left"
        >
          <thead className="bg-soft text-[15px] text-mut2">
            <tr>
              <th scope="col" className="py-3 pl-4">
                <span className="sr-only">Compare</span>
              </th>
              {HEAD.map((name) => (
                <th key={name} scope="col" className="px-3 py-3 font-semibold">
                  {name}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {hits.slice(0, showAll ? undefined : ROWS_AT_FIRST).map((hit) => {
              const isSearched = hit.accession === query.accession;
              return (
                <tr key={hit.accession}>
                  <td className="border-t border-line py-2.5 pl-4">
                    <input
                      type="checkbox"
                      aria-label={`Compare ${hit.species}, ${hit.name}`}
                      checked={isSearched || chosen.has(hit.accession)}
                      disabled={isSearched}
                      onChange={() => flip(hit.accession)}
                      className="block size-5 accent-me"
                    />
                  </td>
                  <th scope="row" className={`${CELL} font-semibold`}>
                    {hit.species}
                  </th>
                  <td className={CELL}>{hit.name}</td>
                  <td className={CELL}>{writeIdentity(hit)}</td>
                  <td className={CELL}>{hit.coverage}%</td>
                  <td className={`${CELL} font-mono text-[15px]`}>{writeEvalue(hit.evalue)}</td>
                  <td className={CELL}>
                    <UniprotLink accession={hit.accession} />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {!showAll && hits.length > ROWS_AT_FIRST && (
        <button
          type="button"
          onClick={() => setShowAll(true)}
          className="min-h-11 self-start font-semibold text-me"
        >
          Show all {hits.length}
        </button>
      )}
      <p aria-live="polite" className="text-[15px] text-mut">
        {problem ??
          (query.kind === "protein"
            ? `Compare your sequence with ${chosen.size} of them.`
            : `Compare ${chosen.size} of them. Your DNA or RNA stays out, because these are proteins.`)}
      </p>
      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          disabled={problem !== undefined || starting}
          onClick={compare}
          className="fill-me min-h-12 rounded-[10px] px-5.5 font-semibold disabled:cursor-not-allowed disabled:opacity-60"
        >
          {starting ? "Starting…" : "Compare the chosen ones"}
        </button>
        {again}
      </div>
      {error && (
        <p role="alert" className="font-semibold text-bad">
          {error}
        </p>
      )}
    </>
  );
}
