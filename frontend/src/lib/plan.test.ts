import { expect, test } from "vitest";

import type { Plan } from "./api";
import { chooseSteps, proteinLabels } from "./plan";

const protein = (species: string, name = "Insulin") => ({
  accession: species,
  protein: name,
  species,
  length: 110,
  chosen: true,
});

const plan: Plan = {
  task: "compare",
  sequence: null,
  message: "",
  aligner: "mafft",
  draw_tree: true,
  proteins: [protein("Human"), protein("Cow")],
  missing: [],
};

test("a tree needs three proteins and the wish for one", () => {
  const tools = (changes: Partial<Plan>, count: number) =>
    chooseSteps({ ...plan, ...changes }, count).map(({ tool }) => tool);
  expect(tools({}, 3)).toEqual(["uniprot", "mafft", "fasttree"]);
  expect(tools({}, 2)).toEqual(["uniprot", "mafft"]);
  expect(tools({ draw_tree: false }, 3)).toEqual(["uniprot", "mafft"]);
});

test("the first step names the protein if there is only one", () => {
  const title = (proteins: Plan["proteins"]) => chooseSteps({ ...plan, proteins }, 2)[0]!.title;
  expect(title(plan.proteins)).toBe("Get the insulin sequences");
  expect(title([protein("Human"), protein("Human", "Myoglobin")])).toBe("Get the sequences");
});

test("proteins of one species are told apart", () => {
  const proteins = [protein("Human"), protein("Human", "Myoglobin"), protein("Cow")];
  expect(proteinLabels(proteins)).toEqual(["Human: Insulin", "Human: Myoglobin", "Cow"]);
});

test("a search gets the protein first, unless the question has a sequence", () => {
  const titles = (changes: Partial<Plan>) =>
    chooseSteps({ ...plan, task: "search", ...changes }, 1).map(({ title }) => title);
  expect(titles({})).toEqual(["Get human insulin", "Search for matches", "Read the facts"]);
  expect(titles({ proteins: [], sequence: "MALW" })).toEqual(["Search for matches", "Read the facts"]);
});
