import { useState } from "react";

import { StepView } from "../../components/StepView";
import type { Matches } from "../../lib/api";
import { Facts } from "./Facts";
import { MatchTable } from "./MatchTable";
import { type MatchStepId, matchTexts } from "./texts";

/** The results of a search: the similar proteins, and what the best one does. */
export function MatchesView({
  projectId,
  matches,
  blastVersion,
  learning,
}: {
  projectId: string;
  matches: Matches;
  blastVersion: string;
  learning: boolean;
}) {
  const [step, setStep] = useState<MatchStepId>("matches");
  return (
    <StepView
      steps={[
        { id: "matches", name: "Similar proteins", tool: `BLAST ${blastVersion}` },
        { id: "facts", name: "Facts", tool: "UniProt" },
      ]}
      step={step}
      onStep={setStep}
      texts={matchTexts(step, matches)}
      learning={learning}
    >
      <div key={step} className="swap flex flex-col gap-4.5">
        {step === "matches" ? (
          <MatchTable projectId={projectId} matches={matches} />
        ) : (
          <Facts matches={matches} />
        )}
      </div>
    </StepView>
  );
}
