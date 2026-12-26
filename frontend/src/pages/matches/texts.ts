import type { StepTexts } from "../../components/StepView";
import type { Matches } from "../../lib/api";

export type MatchStepId = "matches" | "facts";

/** Fixed texts for now, like those of a comparison. */
export function matchTexts(step: MatchStepId, { hits }: Matches): StepTexts {
  if (hits.length === 0) {
    return {
      explain: {
        en: "Nothing in this library looks like your sequence. It can still be real: the library holds only proteins that experts checked.",
        ur: "Is library mein koi protein aap ki sequence jaisi nahi. Phir bhi yeh asli ho sakti hai: library mein sirf wo proteins hain jo experts ne check ki hain.",
      },
      why: "BLAST searches a huge library in one go. No match is an answer too.",
    };
  }
  if (step === "facts") {
    return {
      explain: {
        en: "Proteins that look alike often do the same job. This is what experts wrote about the closest known match, not a test of your sequence.",
        ur: "Milti julti proteins aksar aik jaisa kaam karti hain. Yeh sab se qareebi protein ke baare mein experts ki baat hai, aap ki sequence ka test nahi.",
      },
      why: "UniProt collects what experts know about each protein, with the ID that lets anyone look it up.",
    };
  }
  return {
    explain: {
      en: "The best match is on top. Match says how many letters are the same. Covered says how much of your sequence takes part. The smaller the E-value, the less likely the match is chance.",
      ur: "Sab se acha match upar hai. Match batata hai kitne letters aik jaise hain. Covered batata hai aap ki sequence ka kitna hissa shamil hai. E-value jitni choti ho, match ittefaq hone ka imkaan utna kam hai.",
    },
    why: "BLAST searches a huge library in one go, so you do not have to compare proteins one by one.",
  };
}
