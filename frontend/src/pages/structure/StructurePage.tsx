import { useEffect, useState } from "react";
import { Link, useParams } from "react-router";

import { Body, Hero } from "../../components/Hero";
import { loadStructure } from "../../lib/structure/loadStructure";
import type { Structure } from "../../lib/structure/structure";
import { StructureView } from "./StructureView";

/** The part of the address changes with the protein, so everything starts afresh with it. */
export function StructurePage() {
  const { structureId = "" } = useParams();
  return <LoadedStructure key={structureId} structureId={structureId} />;
}

function LoadedStructure({ structureId }: { structureId: string }) {
  const [structure, setStructure] = useState<Structure>();
  const [error, setError] = useState<string>();

  useEffect(() => {
    const stop = new AbortController();
    loadStructure(structureId, stop.signal).then(
      (found) => !stop.signal.aborted && setStructure(found),
      (problem: Error) => !stop.signal.aborted && setError(problem.message),
    );
    return () => stop.abort();
  }, [structureId]);

  if (structure) return <StructureView structure={structure} />;
  return (
    <>
      <Hero
        crumbs={[
          { label: "Home", to: "/" },
          { label: "Tools", to: "/tools" },
          { label: "See a protein in 3D", to: "/tools/3d" },
          { label: structureId },
        ]}
        title={error ? "We could not open this protein" : "Looking for the protein…"}
      />
      <Body>
        {error && (
          <>
            <p role="alert" className="text-lg font-semibold text-bad">
              {error}
            </p>
            <Link to="/tools/3d" className="button-outline glass self-start">
              Find another protein
            </Link>
          </>
        )}
      </Body>
    </>
  );
}
