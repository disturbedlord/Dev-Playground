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
import { toTechnicalName } from "./utils/nodeFactory";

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
  | { type: "node/update"; id: string; patch: Partial<ComponentData> }
  | { type: "node/delete"; id: string }
  | { type: "edge/add"; edge: Edge<EdgeData> }
  | { type: "edge/update"; id: string; patch: Partial<EdgeData> }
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

    case "node/update": {
      const targetNode = state.nodes.find((n) => n.id === action.id);
      if (!targetNode) return state;

      // When the label changes to a non-empty value, live-sync the node's technical ID
      // and rewire all connected edges so technical names always match user labels.
      let nextId = action.id;
      if (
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

      const nodes = state.nodes.map((node) =>
        node.id === action.id
          ? {
              ...node,
              id: nextId,
              data: { ...node.data, ...action.patch, id: nextId },
            }
          : node,
      );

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

    case "design/replace": {
      return action.state;
    }

    case "design/clear": {
      return { nodes: [], edges: [] };
    }
  }
}
