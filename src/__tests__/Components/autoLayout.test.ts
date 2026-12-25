/**
 * @file autoLayout.test.ts
 * @description Unit tests for the layered left-to-right auto-layout algorithm.
 */

import { describe, expect, it } from "vitest";
import { autoLayoutNodes } from "../../Components/utils/autoLayout";
import {
  createEdge,
  createGroupNode,
  createNodeFromTemplate,
  createTextNode,
} from "../../Components/utils/nodeFactory";
import { getTemplate } from "../../Library";

describe("autoLayoutNodes", () => {
  it("arranges a linear chain strictly left-to-right by topological rank", () => {
    const a = createNodeFromTemplate(getTemplate("client"), { x: 500, y: 400 }, []);
    const b = createNodeFromTemplate(getTemplate("loadBalancer"), { x: 0, y: 0 }, [a]);
    const c = createNodeFromTemplate(getTemplate("server"), { x: 100, y: 100 }, [a, b]);
    const edges = [createEdge(a.id, b.id), createEdge(b.id, c.id)];

    const laidOut = autoLayoutNodes([a, b, c], edges);
    const pos = new Map(laidOut.map((n) => [n.id, n.position]));

    expect(pos.get(a.id)!.x).toBeLessThan(pos.get(b.id)!.x);
    expect(pos.get(b.id)!.x).toBeLessThan(pos.get(c.id)!.x);
  });

  it("preserves child relative positions inside groups and leaves text notes untouched", () => {
    const group = createGroupNode({ x: 0, y: 0 }, [], { label: "Cluster" });
    const child = {
      ...createNodeFromTemplate(getTemplate("server"), { x: 25, y: 35 }, [group]),
      parentId: group.id,
    };
    const note = createTextNode({ x: 999, y: 888 }, [group, child]);

    const laidOut = autoLayoutNodes([group, child, note], []);
    const laidOutChild = laidOut.find((n) => n.id === child.id)!;
    const laidOutNote = laidOut.find((n) => n.id === note.id)!;

    expect(laidOutChild.position).toEqual({ x: 25, y: 35 });
    expect(laidOutNote.position).toEqual({ x: 999, y: 888 });
  });
});
