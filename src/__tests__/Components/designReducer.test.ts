/**
 * @file designReducer.test.ts
 * @description Unit tests for `designReducer` (CRUD, rename ID sync, group
 * parenting, edge deduplication/deletion) and `historyReducer` (Undo/Redo).
 */

import { describe, expect, it } from "vitest";
import {
  designReducer,
  historyReducer,
  type DesignState,
  type HistoryState,
} from "../../Components/designReducer";
import {
  createEdge,
  createGroupNode,
  createNodeFromTemplate,
} from "../../Components/utils/nodeFactory";
import { getTemplate } from "../../Library";

function makeBaseState(): DesignState {
  const client = createNodeFromTemplate(getTemplate("client"), { x: 0, y: 0 }, []);
  const server = createNodeFromTemplate(
    getTemplate("server"),
    { x: 300, y: 0 },
    [client],
  );
  const edge = createEdge(client.id, server.id);
  return { nodes: [client, server], edges: [edge] };
}

describe("designReducer", () => {
  it("clones a node with a unique ID and deep-copied config", () => {
    const state = makeBaseState();
    const serverId = state.nodes[1].id;
    const next = designReducer(state, { type: "node/clone", id: serverId });

    expect(next.nodes).toHaveLength(3);
    const cloned = next.nodes[2];
    expect(cloned.id).toBe(`${serverId}_2`);
    expect(cloned.data.config).not.toBe(state.nodes[1].data.config);
  });

  it("rewrites component ID and incident edges when renaming a component", () => {
    const state = makeBaseState();
    const serverId = state.nodes[1].id;
    const next = designReducer(state, {
      type: "node/update",
      id: serverId,
      patch: { label: "Auth Service" },
    });

    const renamed = next.nodes.find((n) => n.id === "auth_service");
    expect(renamed).toBeDefined();
    expect(renamed?.data.id).toBe("auth_service");
    expect(next.edges[0].target).toBe("auth_service");
    expect(next.edges[0].data?.to).toBe("auth_service");
  });

  it("keeps a Group Box ID stable on rename so child parentId stays intact", () => {
    const group = createGroupNode({ x: 100, y: 100 }, [], { label: "Tier A" });
    const server = {
      ...createNodeFromTemplate(getTemplate("server"), { x: 20, y: 20 }, [group]),
      parentId: group.id,
    };
    const state: DesignState = { nodes: [group, server], edges: [] };

    const next = designReducer(state, {
      type: "node/update",
      id: group.id,
      patch: { label: "Tier B" },
    });

    expect(next.nodes[0].id).toBe(group.id);
    expect(next.nodes[0].data.label).toBe("Tier B");
    expect(next.nodes[1].parentId).toBe(group.id);
  });

  it("removes incident edges when deleting a component", () => {
    const state = makeBaseState();
    const next = designReducer(state, {
      type: "node/delete",
      id: state.nodes[1].id,
    });

    expect(next.nodes).toHaveLength(1);
    expect(next.edges).toHaveLength(0);
  });

  it("ungroups children at world coordinates when deleting a Group Box", () => {
    const group = createGroupNode({ x: 200, y: 150 }, [], { label: "Cluster" });
    const child = {
      ...createNodeFromTemplate(getTemplate("server"), { x: 30, y: 40 }, [group]),
      parentId: group.id,
    };
    const state: DesignState = { nodes: [group, child], edges: [] };

    const next = designReducer(state, { type: "node/delete", id: group.id });
    expect(next.nodes).toHaveLength(1);
    expect(next.nodes[0].parentId).toBeUndefined();
    expect(next.nodes[0].position).toEqual({ x: 230, y: 190 });
  });

  it("deduplicates edges and deletes edges by ID", () => {
    const state = makeBaseState();
    const dup = createEdge(state.nodes[0].id, state.nodes[1].id);
    const afterDup = designReducer(state, { type: "edge/add", edge: dup });
    expect(afterDup.edges).toHaveLength(1);

    const afterDel = designReducer(afterDup, {
      type: "edge/delete",
      id: afterDup.edges[0].id,
    });
    expect(afterDel.edges).toHaveLength(0);
  });

  it("attaches components inside a drawn group rectangle", () => {
    const server = createNodeFromTemplate(
      getTemplate("server"),
      { x: 150, y: 150 },
      [],
    );
    const state: DesignState = { nodes: [server], edges: [] };

    const next = designReducer(state, {
      type: "group/createFromRect",
      rect: { x: 100, y: 100, width: 300, height: 200 },
      label: "API Tier",
    });

    expect(next.nodes).toHaveLength(2);
    expect(next.nodes[0].type).toBe("groupNode");
    expect(next.nodes[1].parentId).toBe(next.nodes[0].id);
    expect(next.nodes[1].position).toEqual({ x: 50, y: 50 });
  });
});

describe("historyReducer", () => {
  it("supports undo and redo while skipping non-undoable selection changes", () => {
    const initial: HistoryState = {
      past: [],
      present: { nodes: [], edges: [] },
      future: [],
    };
    const node = createNodeFromTemplate(getTemplate("server"), { x: 0, y: 0 }, []);

    const added = historyReducer(initial, { type: "node/add", node });
    expect(added.past).toHaveLength(1);
    expect(added.present.nodes).toHaveLength(1);

    // Selection changes should not pollute the undo stack.
    const selected = historyReducer(added, {
      type: "nodes/change",
      changes: [{ id: node.id, type: "select", selected: true }],
    });
    expect(selected.past).toHaveLength(1);

    const undone = historyReducer(selected, { type: "history/undo" });
    expect(undone.present.nodes).toHaveLength(0);
    expect(undone.future).toHaveLength(1);

    const redone = historyReducer(undone, { type: "history/redo" });
    expect(redone.present.nodes).toHaveLength(1);
    expect(redone.future).toHaveLength(0);
  });
});
