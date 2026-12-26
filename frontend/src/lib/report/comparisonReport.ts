import type { Comparison } from "../../pages/results/comparison";
import { changes, finishedLength, fullLength, inSentence, lines } from "../alignment";
import type { Alignment, Tree } from "../api";
import { type Node, parseNewick, rootInMiddle } from "../tree";
import type { AlignedRow, Draft } from "./document";
import { REFERENCES } from "./references";
import { joinNames, startSentence } from "../sentences";

// As many letters as fit on one line, and lines as fit on half a page.
const LETTERS_PER_LINE = 30;
const MOST_LINES = 4;

const KIND_NAMES = { protein: "protein", dna: "DNA", rna: "RNA" };

/** The draft for a comparison. Every number in it is counted from the results. */
export function writeComparisonReport(
  title: string,
  comparison: Comparison,
  alignment: Alignment,
  tree: Tree | null,
): Draft {
  const { names } = comparison;
  const [blocks, isWhole] = cutIntoBlocks(comparison);
  const references = [REFERENCES[alignment.tool_id]];
  if (tree) references.push(REFERENCES.fasttree);
  if (tree && comparison.thing === "protein") references.push(REFERENCES.lgModel);
  if (comparison.rows.some(({ accession }) => accession)) references.push(REFERENCES.uniprot);
  return {
    title,
    parts: [
      { id: "method", text: writeMethod(comparison, alignment, tree) },
      { id: "results", text: writeResults(comparison, tree) },
      {
        id: "alignment",
        caption: `The sequences, aligned${isWhole ? "" : " (the first part)"}. Marked letters differ from ${comparison.reference}.`,
        blocks,
      },
      ...(tree
        ? [
            {
              id: "tree" as const,
              caption: "The tree. It shows which sequences are most alike. Branch lengths are not to scale.",
              newick: tree.result.newick,
              names,
            },
          ]
        : []),
      { id: "references", items: references.toSorted() },
    ],
  };
}

/** How names look inside a sentence. What the user typed stays as it is. */
function sentenceNames({ rows, names }: Comparison): string[] {
  return names.map((name, i) => (rows[i]!.species ? inSentence(name) : name));
}

function writeMethod(comparison: Comparison, alignment: Alignment, tree: Tree | null): string {
  const { rows, reference, thing, aligner, total } = comparison;
  const names = sentenceNames(comparison);
  const kind = KIND_NAMES[alignment.settings.kind ?? "protein"];
  const fromUniprot = names.flatMap((name, i) =>
    rows[i]!.accession ? [`${name} (${rows[i]!.accession})`] : [],
  );
  const byHand = names.filter((_, i) => !rows[i]!.accession);

  const sentences: string[] = [];
  if (fromUniprot.length > 0) {
    const subject = sharedProtein(comparison) ?? kind;
    sentences.push(
      `The ${subject} sequences of ${joinNames(fromUniprot)} were taken from UniProt.`,
    );
  }
  if (byHand.length > 0) {
    sentences.push(`The ${kind} sequences of ${joinNames(byHand)} were added by hand.`);
  }
  sentences.push(`They were aligned with ${withVersion(aligner, alignment.tool_version)}.`);
  if (tree) {
    const model = thing === "protein" ? "LG" : "GTR";
    sentences.push(
      `A tree was drawn from the alignment with ${withVersion("FastTree", tree.tool_version)}, using the ${model} model, and rooted at its midpoint.`,
    );
  }
  const first = rows[0]!;
  sentences.push(
    finishedLength(first) < fullLength(first)
      ? `Differences from ${reference} were counted in the finished protein (${total} positions), not in the parts that the body cuts off.`
      : `Differences from ${reference} were counted at ${total} positions of the alignment.`,
  );
  return sentences.join(" ");
}

/** "insulin", if every UniProt entry is insulin or a numbered form such as Insulin-2. */
function sharedProtein({ rows }: Comparison): string | null {
  const proteins = rows.filter(({ accession }) => accession).map(({ name }) => name);
  const shortest = proteins.toSorted((a, b) => a.length - b.length)[0]!;
  const isShared = proteins.every((name) =>
    /^(-\d+)?$/.test(name.toLowerCase().replace(shortest.toLowerCase(), "")),
  );
  return isShared ? inSentence(shortest) : null;
}

function withVersion(tool: string, version: string | null): string {
  return version ? `${tool} ${version}` : tool;
}

function writeResults(comparison: Comparison, tree: Tree | null): string {
  const { rows, reference, regions, total } = comparison;
  const names = sentenceNames(comparison);
  const others = rows.slice(1).map((row, i) => ({
    name: names[i + 1]!,
    count: regions.flatMap((region) => changes(rows[0]!, row, region)).length,
  }));
  const same = others.filter(({ count }) => count === 0).map(({ name }) => name);
  const different = others
    .filter(({ count }) => count > 0)
    .toSorted((a, b) => a.count - b.count)
    .map(({ name, count }, i) =>
      i === 0
        ? `${name} differed from ${reference} at ${count} of ${total} positions`
        : `${name} at ${count}`,
    );

  const sentences: string[] = [];
  if (same.length > 0) sentences.push(`${joinNames(same)} had the same letters as ${reference}.`);
  if (different.length > 0) sentences.push(`${joinNames(different)}.`);
  const pairs = tree ? closestPairs(tree.result.newick, names) : [];
  if (pairs.length > 0) sentences.push(`in the tree, ${joinNames(pairs)}.`);
  return sentences.map(startSentence).join(" ");
}

/** Leaves that share a branch with nothing else on it, such as "pig grouped with cow". */
function closestPairs(newick: string, names: string[]): string[] {
  const pairs: [number, number][] = [];
  function visit({ children }: Node) {
    const leaves = children.flatMap(({ leaf }) => (leaf === undefined ? [] : [leaf]));
    if (leaves.length === 2 && children.length === 2) {
      pairs.push([Math.min(...leaves), Math.max(...leaves)]);
    }
    children.forEach(visit);
  }
  visit(rootInMiddle(parseNewick(newick)));
  return pairs
    .toSorted(([a], [b]) => a - b)
    .map(([a, b]) => `${names[a]} grouped with ${names[b]}`);
}

/** The alignment in blocks, and whether that is all of it. */
function cutIntoBlocks({ rows, names, regions }: Comparison): [AlignedRow[][], boolean] {
  const pieces = regions.flatMap((region) => lines(region, LETTERS_PER_LINE));
  const blocks = pieces.slice(0, MOST_LINES).map(({ from, to }) =>
    rows.map((row, i) => ({
      name: names[i]!,
      letters: row.aligned.slice(from, to),
      other: rows[0]!.aligned.slice(from, to),
    })),
  );
  return [blocks, pieces.length <= MOST_LINES];
}
