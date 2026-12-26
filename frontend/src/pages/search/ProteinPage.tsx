import { useEffect, useState } from "react";
import { Link, useParams } from "react-router";

import { Body, Hero } from "../../components/Hero";
import { getProtein, type Protein } from "../../lib/uniprot";
import { ProteinFacts } from "./ProteinFacts";
import { SequencePanel } from "./SequencePanel";

export function ProteinPage() {
  const { accession = "" } = useParams();
  return <LoadedProtein key={accession} accession={accession.toUpperCase()} />;
}

function LoadedProtein({ accession }: { accession: string }) {
  const [protein, setProtein] = useState<Protein>();
  const [error, setError] = useState<string>();

  useEffect(() => {
    const stop = new AbortController();
    getProtein(accession, stop.signal).then(
      (found) => !stop.signal.aborted && setProtein(found),
      (problem: Error) => !stop.signal.aborted && setError(problem.message),
    );
    return () => stop.abort();
  }, [accession]);

  return (
    <>
      <Hero
        crumbs={[
          { label: "Home", to: "/" },
          { label: "Tools", to: "/tools" },
          { label: "Find a gene or protein", to: "/tools/search" },
          { label: accession },
        ]}
        title={protein?.name ?? (error ? "We could not open this protein" : "Looking it up…")}
        intro={
          protein && [protein.species, protein.gene && `gene ${protein.gene}`].filter(Boolean).join(", ")
        }
      />
      <Body>
        {error && (
          <>
            <p role="alert" className="text-lg font-semibold text-bad">
              {error}
            </p>
            <Link to="/tools/search" className="button-outline glass self-start">
              Search again
            </Link>
          </>
        )}
        {protein && (
          <>
            <NextSteps accession={accession} />
            <ProteinFacts protein={protein} />
            <SequencePanel protein={protein} />
          </>
        )}
      </Body>
    </>
  );
}

function NextSteps({ accession }: { accession: string }) {
  return (
    <nav aria-label="What to do with it" className="flex flex-wrap gap-2.5">
      <Link
        to={`/tools/3d/${accession}`}
        className="fill-me flex min-h-12 items-center rounded-[10px] px-5 font-semibold"
      >
        See it in 3D
      </Link>
      <Link to={`/tools/similar?ids=${accession}`} className="button-outline glass">
        Find similar proteins
      </Link>
      <Link to={`/tools/compare?ids=${accession}`} className="button-outline glass">
        Compare it with others
      </Link>
    </nav>
  );
}
