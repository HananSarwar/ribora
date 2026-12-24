/** A tree node. Leaves have a `leaf` number: the position of their row in the alignment. */
export type Node = { leaf?: number; length: number; children: Node[] };

/** Read Newick text such as "(0:0.1,(1:0.2,2:0.3)0.9:0.1);". */
export function parseNewick(text: string): Node {
  let at = 0;
  function token(pattern: RegExp): string {
    pattern.lastIndex = at;
    const found = pattern.exec(text)?.[0] ?? "";
    at += found.length;
    return found;
  }
  function node(): Node {
    const children: Node[] = [];
    if (text[at] === "(") {
      do {
        at++;
        children.push(node());
      } while (text[at] === ",");
      if (text[at] !== ")") throw new Error("Unreadable tree");
      at++;
    }
    // On inner nodes the label is FastTree's confidence, which we do not show.
    const label = token(/[^:,()]*/y);
    const length = Number(token(/:[^,()]*/y).slice(1));
    return children.length > 0
      ? { length, children }
      : { leaf: Number(label), length, children };
  }
  return node();
}

type Edge = { to: number; length: number };

/**
 * Put the root halfway between the two leaves that are furthest apart. FastTree
 * does not say where a tree starts, and a drawing has to start somewhere.
 */
export function rootInMiddle(tree: Node): Node {
  const edges: Edge[][] = [];
  const leaves: (number | undefined)[] = [];
  function add(node: Node): number {
    const id = edges.push([]) - 1;
    leaves[id] = node.leaf;
    for (const child of node.children) {
      const to = add(child);
      edges[id]!.push({ to, length: child.length });
      edges[to]!.push({ to: id, length: child.length });
    }
    return id;
  }
  add(tree);

  function furthest(start: number): { path: number[]; distance: number } {
    let best = { path: [start], distance: 0 };
    function walk(id: number, path: number[], distance: number) {
      if (distance > best.distance) best = { path, distance };
      for (const { to, length } of edges[id]!) {
        if (to !== path.at(-2)) walk(to, [...path, to], distance + length);
      }
    }
    walk(start, [start], 0);
    return best;
  }
  const end = furthest(0).path.at(-1)!;
  const { path, distance } = furthest(end);
  if (distance === 0) return tree;

  function hang(id: number, parent: number, length: number): Node {
    const children = edges[id]!.filter(({ to }) => to !== parent).map((edge) =>
      hang(edge.to, id, edge.length),
    );
    return leaves[id] === undefined
      ? { length, children }
      : { leaf: leaves[id], length, children };
  }
  let left = distance / 2;
  for (let i = 0; ; i++) {
    const id = path[i]!;
    const next = path[i + 1]!;
    const { length } = edges[id]!.find(({ to }) => to === next)!;
    if (left < length) {
      if (left === 0) return hang(id, -1, 0);
      return { length: 0, children: [hang(id, next, left), hang(next, id, length - left)] };
    }
    left -= length;
  }
}

export type Placed = {
  leaf?: number;
  x: number;
  y: number;
  parent?: Placed;
  children: Placed[];
};

export const LEAF_X = 470;
const ROOT_X = 100;
const ROW = 64;

/**
 * Give every node a position, with the reference (leaf 0) at the top. Inner
 * nodes are evenly spaced: the drawing shows who groups with whom, not distance.
 */
export function layout(root: Node): { nodes: Placed[]; height: number } {
  const smallest = (node: Node): number => node.leaf ?? Math.min(...node.children.map(smallest));
  const depth = (node: Node): number =>
    node.leaf === undefined ? 1 + Math.max(...node.children.map(depth)) : 0;
  const step = Math.min(100, 300 / Math.max(1, depth(root) - 1));

  const nodes: Placed[] = [];
  let row = 0;
  function place(node: Node, level: number, parent?: Placed): Placed {
    const placed: Placed = { leaf: node.leaf, x: ROOT_X + level * step, y: 0, parent, children: [] };
    nodes.push(placed);
    if (node.leaf !== undefined) {
      placed.x = LEAF_X;
      placed.y = 38 + ROW * row++;
      return placed;
    }
    placed.children = node.children
      .toSorted((a, b) => smallest(a) - smallest(b))
      .map((child) => place(child, level + 1, placed));
    placed.y = (placed.children[0]!.y + placed.children.at(-1)!.y) / 2;
    return placed;
  }
  place(root, 0);
  return { nodes, height: ROW * row + 10 };
}

/** The line along the tree from one leaf to another, and the node where they meet. */
export function route(from: Placed, to: Placed): { path: string; meet: Placed } {
  const above = (node: Placed): Placed[] => (node.parent ? [node, ...above(node.parent)] : [node]);
  const up = above(from);
  const down = above(to);
  const meet = up.find((node) => down.includes(node))!;
  const climb = up.slice(1, up.indexOf(meet) + 1).map(({ x, y }) => `H${x}V${y}`);
  const descend = down.slice(0, down.indexOf(meet)).toReversed().map(({ x, y }) => `V${y}H${x}`);
  return { path: `M${from.x} ${from.y}${climb.join("")}${descend.join("")}`, meet };
}
