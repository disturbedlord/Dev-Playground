/**
 * @file autoLayout.ts
 * @description Zero-dependency left-to-right layered DAG layout utility.
 *
 * Computes topological columns from the directed edge graph and arranges
 * top-level nodes (and Group Boxes) with even horizontal/vertical spacing,
 * while preserving relative positions of child nodes inside Group Boxes and
 * leaving freeform Text Notes untouched.
 */

import type { Edge, Node } from "@xyflow/react";
import type { ComponentData, EdgeData } from "../../Types/design";

const COL_GAP = 100;
const ROW_GAP = 56;
const START_X = 280;
const START_Y = 100;

/**
 * Return a new array of nodes with top-level components and groups arranged
 * cleanly left-to-right by topological rank.
 */
export function autoLayoutNodes(
  nodes: Node<ComponentData>[],
  edges: Edge<EdgeData>[],
): Node<ComponentData>[] {
  const topLevel = nodes.filter((n) => !n.parentId && n.type !== "textNode");
  if (topLevel.length === 0) return nodes;

  const byId = new Map(nodes.map((n) => [n.id, n]));
  const topSet = new Set(topLevel.map((n) => n.id));

  // Map any child node ID up to its top-level group ID so edges into/out of groups rank cleanly.
  const toTopId = (id: string): string | null => {
    const node = byId.get(id);
    if (!node) return null;
    if (node.parentId && topSet.has(node.parentId)) return node.parentId;
    return topSet.has(id) ? id : null;
  };

  const adj = new Map<string, Set<string>>();
  const inDegree = new Map<string, number>();
  for (const n of topLevel) {
    adj.set(n.id, new Set());
    inDegree.set(n.id, 0);
  }

  for (const edge of edges) {
    const src = toTopId(edge.source);
    const tgt = toTopId(edge.target);
    if (!src || !tgt || src === tgt) continue;
    const neighbors = adj.get(src)!;
    if (!neighbors.has(tgt)) {
      neighbors.add(tgt);
      inDegree.set(tgt, (inDegree.get(tgt) ?? 0) + 1);
    }
  }

  // Assign columns via BFS from zero-in-degree roots; break cycles cleanly.
  const rank = new Map<string, number>();
  const queue: string[] = [];

  for (const n of topLevel) {
    if ((inDegree.get(n.id) ?? 0) === 0) {
      rank.set(n.id, 0);
      queue.push(n.id);
    }
  }

  // If every node is part of a cycle, seed with the first node.
  if (queue.length === 0 && topLevel.length > 0) {
    rank.set(topLevel[0].id, 0);
    queue.push(topLevel[0].id);
  }

  const visited = new Set<string>(queue);
  while (queue.length > 0) {
    const curr = queue.shift()!;
    const currRank = rank.get(curr) ?? 0;
    for (const next of adj.get(curr) ?? []) {
      if (!visited.has(next)) {
        visited.add(next);
        rank.set(next, currRank + 1);
        queue.push(next);
      } else {
        // Only push forward if it doesn't create an infinite cycle bump.
        const existing = rank.get(next) ?? 0;
        if (existing <= currRank && currRank + 1 < topLevel.length) {
          rank.set(next, currRank + 1);
        }
      }
    }
  }

  // Any disconnected nodes not reached yet go into column 0.
  for (const n of topLevel) {
    if (!rank.has(n.id)) rank.set(n.id, 0);
  }

  // Group nodes by column rank.
  const columns = new Map<number, Node<ComponentData>[]>();
  for (const n of topLevel) {
    const col = rank.get(n.id) ?? 0;
    const list = columns.get(col) ?? [];
    list.push(n);
    columns.set(col, list);
  }

  const sortedCols = [...columns.keys()].sort((a, b) => a - b);
  const getW = (n: Node<ComponentData>) =>
    Number(n.measured?.width ?? n.style?.width ?? 160);
  const getH = (n: Node<ComponentData>) =>
    Number(n.measured?.height ?? n.style?.height ?? 72);

  // Compute max column height so shorter columns are vertically centered.
  let maxColHeight = 0;
  for (const col of sortedCols) {
    const colNodes = columns.get(col)!;
    const totalH =
      colNodes.reduce((sum, n) => sum + getH(n), 0) +
      Math.max(0, colNodes.length - 1) * ROW_GAP;
    maxColHeight = Math.max(maxColHeight, totalH);
  }

  const nextPositions = new Map<string, { x: number; y: number }>();
  let cursorX = START_X;

  for (const col of sortedCols) {
    const colNodes = columns.get(col)!;
    const colWidth = Math.max(...colNodes.map(getW));
    const colHeight =
      colNodes.reduce((sum, n) => sum + getH(n), 0) +
      Math.max(0, colNodes.length - 1) * ROW_GAP;
    let cursorY = START_Y + Math.round((maxColHeight - colHeight) / 2);

    for (const n of colNodes) {
      nextPositions.set(n.id, { x: cursorX, y: cursorY });
      cursorY += getH(n) + ROW_GAP;
    }

    cursorX += colWidth + COL_GAP;
  }

  return nodes.map((n) => {
    const pos = nextPositions.get(n.id);
    return pos ? { ...n, position: pos } : n;
  });
}
