import { expect, test } from "vitest";

import { findTools, TOOL_CARDS } from "./tools";

test("searching for tools", () => {
  const find = (word: string) => findTools(word).map(({ job }) => job);
  expect(find(" blast ")).toEqual(["Find similar sequences"]);
  expect(find("3d")).toEqual(["See a protein in 3D"]);
  expect(find("nonsense")).toEqual([]);
  expect(findTools("")).toEqual(TOOL_CARDS);
});
