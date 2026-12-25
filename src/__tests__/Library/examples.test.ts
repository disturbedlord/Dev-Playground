/**
 * @file examples.test.ts
 * @description Structural integrity tests for every built-in system design example.
 */

import { describe, expect, it } from "vitest";
import { getTemplate } from "../../Library";
import { systemExamples } from "../../Library/examples";

describe("systemExamples graph integrity", () => {
  it("has at least one built-in example with unique IDs", () => {
    expect(systemExamples.length).toBeGreaterThan(0);
    const ids = new Set(systemExamples.map((e) => e.id));
    expect(ids.size).toBe(systemExamples.length);
  });

  for (const example of systemExamples) {
    it(`example '${example.id}' has valid nodes, edges, groups, and templates`, () => {
      const doc = example.build();
      const nodeIds = new Set<string>();
      const nodeIndexById = new Map<string, number>();

      doc.nodes.forEach((node, idx) => {
        expect(nodeIds.has(node.id)).toBe(false);
        nodeIds.add(node.id);
        nodeIndexById.set(node.id, idx);

        if (node.type === "componentNode") {
          const tpl = getTemplate(node.data.templateId);
          expect(tpl.id).toBe(node.data.templateId);
        }
      });

      // Every parentId must reference a groupNode that appears earlier in nodes[].
      for (const node of doc.nodes) {
        if (!node.parentId) continue;
        const parentIdx = nodeIndexById.get(node.parentId);
        const childIdx = nodeIndexById.get(node.id);
        expect(parentIdx).toBeDefined();
        expect(parentIdx!).toBeLessThan(childIdx!);
        expect(doc.nodes[parentIdx!].type).toBe("groupNode");
      }

      // Every edge must connect two existing nodes without self-loops.
      for (const edge of doc.edges) {
        expect(nodeIds.has(edge.source)).toBe(true);
        expect(nodeIds.has(edge.target)).toBe(true);
        expect(edge.source).not.toBe(edge.target);
      }
    });
  }
});
