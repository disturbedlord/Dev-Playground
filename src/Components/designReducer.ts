/**
 * @file designReducer.ts
 * @description Single typed reducer managing both nodes and edges of the canvas.
 *
 * Combining nodes and edges into one reducer guarantees atomic updates (for
 * example, deleting a node immediately removes all its incident edges in the
 * same state transition) and keeps the DesignDoc as the single source of truth.
 */

import {
  applyEdgeChanges,
  applyNodeChanges,
  type Edge,
  type EdgeChange,
  type Node,
  type NodeChange,
} from "@xyflow/react";
import type { ComponentData, EdgeData } from "../Types/design";
import { createGroupNode, toTechnicalName } from "./utils/nodeFactory";

/**
 * State managed by `designReducer` in Flow.tsx.
 */
export type DesignState = {
  nodes: Node<ComponentData>[];
  edges: Edge<EdgeData>[];
};

/**
 * Discriminated union of all valid actions on the design graph.
 */
export type DesignAction =
  | { type: "nodes/change"; changes: NodeChange<Node<ComponentData>>[] }
  | { type: "edges/change"; changes: EdgeChange<Edge<EdgeData>>[] }
  | { type: "node/add"; node: Node<ComponentData> }
  | { type: "node/clone"; id: string }
  | { type: "group/add"; node: Node<ComponentData> }
  | {
      type: "group/createFromRect";
      rect: { x: number; y: number; width: number; height: number };
      label?: string;
    }
  | { type: "group/wrap"; nodeIds: string[]; label?: string }
  | {
      type: "group/reparent";
      nodeId: string;
      newParentId: string | undefined;
      newPosition: { x: number; y: number };
    }
  | { type: "node/update"; id: string; patch: Partial<ComponentData> }
  | { type: "node/delete"; id: string }
  | { type: "edge/add"; edge: Edge<EdgeData> }
  | { type: "edge/update"; id: string; patch: Partial<EdgeData> }
  | { type: "edge/delete"; id: string }
  | { type: "design/replace"; state: DesignState }
  | { type: "design/clear" };

/**
 * Pure reducer for all canvas node and edge mutations.
 */
export function designReducer(
  state: DesignState,
  action: DesignAction,
): DesignState {
  switch (action.type) {
    case "nodes/change": {
      return {
        ...state,
        nodes: applyNodeChanges(action.changes, state.nodes),
      };
    }

    case "edges/change": {
      return {
        ...state,
        edges: applyEdgeChanges(action.changes, state.edges),
      };
    }

    case "node/add": {
      return {
        ...state,
        nodes: [...state.nodes, action.node],
      };
    }

    case "node/clone": {
      const src = state.nodes.find((n) => n.id === action.id);
      if (!src) return state;

      const nextId = toTechnicalName(
        src.data.label,
        state.nodes.map((n) => n.id),
      );

      const cloned: Node<ComponentData> = {
        id: nextId,
        type: src.type,
        parentId: src.parentId,
        zIndex: src.zIndex,
        selected: false,
        position: {
          x: src.position.x + 32,
          y: src.position.y + 32,
        },
        data: {
          ...src.data,
          id: nextId,
          config: { ...src.data.config },
          configSchema: src.data.configSchema.map((p) => ({ ...p })),
        },
        style: src.style ? { ...src.style } : undefined,
      };

      return {
        ...state,
        nodes: [...state.nodes, cloned],
      };
    }

    case "group/add": {
      // Group nodes must appear before child nodes in React Flow's nodes array.
      return {
        ...state,
        nodes: [action.node, ...state.nodes],
      };
    }

    case "group/createFromRect": {
      const { rect } = action;
      const groupW = Math.max(180, rect.width);
      const groupH = Math.max(120, rect.height);
      const groupNode = createGroupNode(
        { x: rect.x, y: rect.y },
        state.nodes,
        { label: action.label ?? "Group", width: groupW, height: groupH },
      );

      const byId = new Map(state.nodes.map((n) => [n.id, n]));
      const getAbs = (n: Node<ComponentData>) => {
        if (!n.parentId) return n.position;
        const p = byId.get(n.parentId);
        return p
          ? { x: p.position.x + n.position.x, y: p.position.y + n.position.y }
          : n.position;
      };

      // Attach every non-group, non-text component whose center falls inside the drawn box.
      const updatedNodes = state.nodes.map((n) => {
        if (n.type === "groupNode" || n.type === "textNode") return n;
        const abs = getAbs(n);
        const w = Number(n.measured?.width ?? n.style?.width ?? 160);
        const h = Number(n.measured?.height ?? n.style?.height ?? 72);
        const cx = abs.x + w / 2;
        const cy = abs.y + h / 2;
        const inside =
          cx >= rect.x &&
          cx <= rect.x + groupW &&
          cy >= rect.y &&
          cy <= rect.y + groupH;
        if (!inside) return n;
        return {
          ...n,
          parentId: groupNode.id,
          position: { x: abs.x - rect.x, y: abs.y - rect.y },
        };
      });

      return {
        ...state,
        nodes: [groupNode, ...updatedNodes],
      };
    }

    case "group/wrap": {
      const members = state.nodes.filter(
        (n) => action.nodeIds.includes(n.id) && n.type !== "groupNode",
      );
      if (members.length === 0) return state;

      // Compute absolute bounding box of all selected nodes.
      const byId = new Map(state.nodes.map((n) => [n.id, n]));
      const getAbs = (n: Node<ComponentData>) => {
        if (!n.parentId) return n.position;
        const p = byId.get(n.parentId);
        return p
          ? { x: p.position.x + n.position.x, y: p.position.y + n.position.y }
          : n.position;
      };

      let minX = Infinity;
      let minY = Infinity;
      let maxX = -Infinity;
      let maxY = -Infinity;
      for (const m of members) {
        const abs = getAbs(m);
        const w = Number(m.measured?.width ?? m.style?.width ?? 160);
        const h = Number(m.measured?.height ?? m.style?.height ?? 72);
        minX = Math.min(minX, abs.x);
        minY = Math.min(minY, abs.y);
        maxX = Math.max(maxX, abs.x + w);
        maxY = Math.max(maxY, abs.y + h);
      }

      const padX = 36;
      const padTop = 44;
      const padBottom = 36;
      const groupPos = { x: minX - padX, y: minY - padTop };
      const groupNode = createGroupNode(groupPos, state.nodes, {
        label: action.label ?? "Group",
        width: Math.max(220, maxX - minX + padX * 2),
        height: Math.max(150, maxY - minY + padTop + padBottom),
      });

      const memberSet = new Set(members.map((m) => m.id));
      const updatedNodes = state.nodes.map((n) => {
        if (!memberSet.has(n.id)) return n;
        const abs = getAbs(n);
        return {
          ...n,
          parentId: groupNode.id,
          position: { x: abs.x - groupPos.x, y: abs.y - groupPos.y },
        };
      });

      return {
        ...state,
        nodes: [groupNode, ...updatedNodes],
      };
    }

    case "group/reparent": {
      const updated = state.nodes.map((n) =>
        n.id === action.nodeId
          ? {
              ...n,
              parentId: action.newParentId,
              position: action.newPosition,
            }
          : n,
      );
      // Ensure group nodes always precede non-group nodes in the array.
      const groups = updated.filter((n) => n.type === "groupNode");
      const others = updated.filter((n) => n.type !== "groupNode");
      return { ...state, nodes: [...groups, ...others] };
    }

    case "node/update": {
      const targetNode = state.nodes.find((n) => n.id === action.id);
      if (!targetNode) return state;

      // Only live-sync technical IDs for real simulation components (componentNode).
      // Visual-only Group Boxes and Text Notes keep their stable ID so renaming
      // a Group Box never breaks `parentId` references on its child components.
      let nextId = action.id;
      if (
        targetNode.type !== "groupNode" &&
        targetNode.type !== "textNode" &&
        typeof action.patch.label === "string" &&
        action.patch.label.trim().length > 0 &&
        action.patch.label !== targetNode.data.label
      ) {
        nextId = toTechnicalName(
          action.patch.label,
          state.nodes.map((n) => n.id),
          action.id,
        );
      }

      const nodes = state.nodes.map((node) => {
        if (node.id === action.id) {
          return {
            ...node,
            id: nextId,
            data: { ...node.data, ...action.patch, id: nextId },
          };
        }
        if (nextId !== action.id && node.parentId === action.id) {
          return { ...node, parentId: nextId };
        }
        return node;
      });

      if (nextId === action.id) {
        return { ...state, nodes };
      }

      const edges = state.edges.map((edge) => {
        const source = edge.source === action.id ? nextId : edge.source;
        const target = edge.target === action.id ? nextId : edge.target;
        if (source === edge.source && target === edge.target) return edge;
        return {
          ...edge,
          id: `e-${source}-${target}`,
          source,
          target,
          data: {
            ...edge.data,
            from: source,
            to: target,
          },
        };
      });

      return { nodes, edges };
    }

    case "node/delete": {
      const target = state.nodes.find((n) => n.id === action.id);
      if (target?.type === "groupNode") {
        // Deleting a Group Box ungroups its children and preserves them at their world positions.
        const nodes = state.nodes
          .filter((n) => n.id !== action.id)
          .map((n) =>
            n.parentId === action.id
              ? {
                  ...n,
                  parentId: undefined,
                  position: {
                    x: target.position.x + n.position.x,
                    y: target.position.y + n.position.y,
                  },
                }
              : n,
          );
        return { ...state, nodes };
      }

      return {
        nodes: state.nodes.filter((node) => node.id !== action.id),
        // Remove any edge whose source or target was the deleted node.
        edges: state.edges.filter(
          (edge) => edge.source !== action.id && edge.target !== action.id,
        ),
      };
    }

    case "edge/add": {
      // Prevent duplicate edges between the same pair of nodes.
      const exists = state.edges.some(
        (e) =>
          e.source === action.edge.source && e.target === action.edge.target,
      );
      if (exists) return state;
      return {
        ...state,
        edges: [...state.edges, action.edge],
      };
    }

    case "edge/update": {
      return {
        ...state,
        edges: state.edges.map((edge) =>
          edge.id === action.id
            ? {
                ...edge,
                data: {
                  from: edge.data?.from ?? edge.source,
                  to: edge.data?.to ?? edge.target,
                  ...edge.data,
                  ...action.patch,
                },
              }
            : edge,
        ),
      };
    }

    case "edge/delete": {
      return {
        ...state,
        edges: state.edges.filter((edge) => edge.id !== action.id),
      };
    }

    case "design/replace": {
      return action.state;
    }

    case "design/clear": {
      return { nodes: [], edges: [] };
    }
  }
}

/** Undo/Redo history wrapper around `DesignState` (capped at 50 snapshots). */
export type HistoryState = {
  past: DesignState[];
  present: DesignState;
  future: DesignState[];
};

/** Actions accepted by `historyReducer` (all `DesignAction`s plus undo/redo). */
export type HistoryAction =
  | DesignAction
  | { type: "history/undo" }
  | { type: "history/redo" };

const MAX_HISTORY = 50;

/**
 * Determine whether a `DesignAction` should record an undo snapshot.
 * Skips high-frequency transient changes (dragging frames, selection toggles,
 * resize measurement ticks) so Ctrl+Z undoes meaningful user edits cleanly.
 */
function isUndoableAction(action: DesignAction): boolean {
  if (action.type === "nodes/change") {
    return action.changes.some((c) => c.type === "remove");
  }
  if (action.type === "edges/change") {
    return action.changes.some((c) => c.type === "remove");
  }
  return true;
}

/**
 * History-aware reducer wrapping `designReducer` with Undo/Redo support.
 */
export function historyReducer(
  state: HistoryState,
  action: HistoryAction,
): HistoryState {
  if (action.type === "history/undo") {
    if (state.past.length === 0) return state;
    const previous = state.past[state.past.length - 1];
    return {
      past: state.past.slice(0, -1),
      present: previous,
      future: [state.present, ...state.future],
    };
  }

  if (action.type === "history/redo") {
    if (state.future.length === 0) return state;
    const next = state.future[0];
    return {
      past: [...state.past, state.present].slice(-MAX_HISTORY),
      present: next,
      future: state.future.slice(1),
    };
  }

  const nextPresent = designReducer(state.present, action);
  if (nextPresent === state.present) return state;

  if (!isUndoableAction(action)) {
    return { ...state, present: nextPresent };
  }

  return {
    past: [...state.past, state.present].slice(-MAX_HISTORY),
    present: nextPresent,
    future: [],
  };
}
