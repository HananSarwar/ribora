import { inSentence } from "../../lib/alignment";
import { joinNames, startSentence } from "../../lib/sentences";
import { isAgreed, type RunComparison } from "./runs";

/** What the two runs are called on the screen. */
export type RunNames = { first: string; own: string };

export function writeTitle({ pairs }: RunComparison, { first, own }: RunNames): string {
  const agreed = pairs.filter(isAgreed).length;
  const runs = `${own} and the ${inSentence(first)}`;
  return agreed === pairs.length
    ? `${runs} agree on everything`
    : `${runs} agree on ${agreed} of ${pairs.length}`;
}

/** Why the runs differ. Every reason comes from the two results. */
export function explainDifferences(
  { pairs }: RunComparison,
  names: RunNames,
  toolsDiffer: boolean,
): string {
  if (pairs.every(isAgreed)) {
    return toolsDiffer
      ? "Two different tools gave the same matches. That makes the result easier to trust."
      : "The same tool gave the same matches, as it should.";
  }
  const namesOf = (rows: typeof pairs) => joinNames(rows.map(({ name }) => inSentence(name)));
  const added = pairs.filter(({ first }) => first === null);
  const leftOut = pairs.filter(({ own }) => own === null);
  const changed = pairs.filter((pair) => !isAgreed(pair) && pair.first !== null && pair.own !== null);
  const reasons = [
    added.length > 0 && `you added ${namesOf(added)}, which the ${inSentence(names.first)} did not include.`,
    leftOut.length > 0 && `you left out ${namesOf(leftOut)}.`,
    changed.length > 0 &&
      `the match of ${namesOf(changed)} is different, because the letters were lined up in another way.`,
  ];
  return reasons
    .filter((reason) => reason !== false)
    .map(startSentence)
    .join(" ");
}
