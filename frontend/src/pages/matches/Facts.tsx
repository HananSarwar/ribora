import { StepTitle } from "../../components/Table";
import { UniprotLink } from "../../components/UniprotLink";
import type { Matches } from "../../lib/api";
import { verdict } from "../../lib/matches";

export function Facts({ matches }: { matches: Matches }) {
  const known = matches.function;
  const source = matches.hits.find(({ accession }) => accession === known?.accession);
  return (
    <>
      <StepTitle>{verdict(matches)}</StepTitle>
      {known && source ? (
        <>
          <p className="max-w-[66ch] text-lg">{known.text}</p>
          <p className="text-[15px] text-mut">
            From UniProt, about {source.name} ({source.species}),{" "}
            <UniprotLink accession={source.accession} />
          </p>
        </>
      ) : (
        <p>UniProt does not say what {matches.hits.length > 0 ? "these proteins do" : "it does"}.</p>
      )}
    </>
  );
}
