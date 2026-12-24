import { expect, test } from "vitest";

import { layout, type Node, parseNewick, rootInMiddle, route } from "./tree";

// FastTree's answer for human, chimpanzee, pig, cow and mouse insulin.
const INSULIN =
  "(4:0.229206252,(0:0.000000005,1:0.019809872)0.896:0.078381025,(2:0.030205991,3:0.114078463)0.836:0.064036837);";

const shape = (node: Node): unknown => node.leaf ?? node.children.map(shape);

test("reads the tree", () => {
  const tree = parseNewick(INSULIN);
  expect(shape(tree)).toEqual([4, [0, 1], [2, 3]]);
  expect(tree.children[0]!.length).toBe(0.229206252);
});

test("reads small numbers and refuses broken text", () => {
  expect(parseNewick("(0:1e-05,1:2,2:0.0);").children[0]!.length).toBe(1e-5);
  expect(() => parseNewick("(0:1,1:2")).toThrow();
});

test("the root goes between mouse and the others", () => {
  const rooted = rootInMiddle(parseNewick(INSULIN));
  expect(rooted.children).toHaveLength(2);
  const mouse = rooted.children.find((child) => child.leaf === 4)!;
  // Half of mouse to cow, the longest way through the tree.
  expect(mouse.length).toBeCloseTo((0.229206252 + 0.064036837 + 0.114078463) / 2);
});

test("identical sequences keep the tree as it is", () => {
  const tree = parseNewick("(0:0.0,1:0.0,2:0.0);");
  expect(rootInMiddle(tree)).toBe(tree);
});

test("no leaf is lost, wherever the middle falls", () => {
  for (const text of ["(0:1,1:1,2:1);", "(0:5,1:1,2:1);", "(0:0,(1:0,2:3)1:1,(3:2,4:0)1:2);"]) {
    const { nodes } = layout(rootInMiddle(parseNewick(text)));
    const leaves = nodes.flatMap(({ leaf }) => (leaf === undefined ? [] : [leaf]));
    expect(leaves.toSorted()).toEqual([...Array(leaves.length).keys()]);
  }
});

test("the drawing puts the reference on top and close species next to it", () => {
  const { nodes, height } = layout(rootInMiddle(parseNewick(INSULIN)));
  const leaves = nodes.filter(({ leaf }) => leaf !== undefined).toSorted((a, b) => a.y - b.y);
  expect(leaves.map(({ leaf }) => leaf)).toEqual([0, 1, 2, 3, 4]);
  expect(height).toBe(330);

  const [human, chimpanzee, , , mouse] = leaves;
  expect(route(chimpanzee!, human!).path).toBe("M470 102H300V70V38H470");
  expect(route(mouse!, human!).meet).toBe(nodes[0]);
});
