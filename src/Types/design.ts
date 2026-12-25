/**
 * @file design.ts
 * @description Core data structures for the visual system design document.
 *
 * This file defines the single source of truth for a user's system sketch:
 * nodes (components with their code and config), edges (directed connections),
 * and the versioned DesignDoc persisted to localStorage.
 */

import type { Edge, Node } from "@xyflow/react";

/**
 * Describes a single configurable parameter exposed by a component template.
 * The Inspector's ConfigForm renders an input for each ParamDef, and the
 * resulting values are injected into the component's worker as `config`.
 */
export type ParamDef = {
  /** Property name read in component code as `config.<key>`. */
  key: string;
  /** Human-readable label shown in the Config tab. */
  label: string;
  /** Input control type rendered in the ConfigForm. */
  type: "number" | "string" | "boolean";
  /** Initial value copied into a new node's config when created from a template. */
  default: number | string | boolean;
  /** Optional short explanation shown beneath the input. */
  help?: string;
};

/**
 * Runtime-editable data stored on every React Flow node in the design.
 * Because DesignDoc is the single source of truth, all edits (label, code,
 * config) live here and are read by SimulationEngine when Run is clicked.
 */
export type ComponentData = {
  /** Stable component identifier (e.g. "c1", "c2"), also used as the React Flow node id. */
  id: string;
  /** Display name shown on the node and in log entries. */
  label: string;
  /** JavaScript body executed inside this component's Web Worker during simulation. */
  code: string;
  /** ID of the template this component was created from (determines default icon & accent color). */
  templateId: string;
  /** Optional user-chosen icon key from `SYSTEM_ICONS` overriding the template default. */
  iconKey?: string;
  /** Optional user-chosen accent hex color overriding the template default. */
  color?: string;
  /** Current parameter values passed to the component's script as `config`. */
  config: Record<string, number | string | boolean>;
  /** Schema describing which parameters appear in the Config tab for this node. */
  configSchema: ParamDef[];
};

/**
 * Data payload attached to each directed React Flow edge.
 * Edges define both the visual arrow and the allowed message routing graph,
 * plus optional routing labels and chaos-injection settings.
 */
export type EdgeData = {
  /** Source component ID. */
  from: string;
  /** Target component ID. */
  to: string;
  /** Optional routing label (e.g. "/users", "/orders", "shard-0") exposed via `TargetInfo()`. */
  label?: string;
  /** Optional real-world network preset ID ("lan" | "wifi" | "5g" | "4g" | "3g" | "satellite"). */
  networkProfile?: string;
  /** Extra network latency (ms) injected on this edge in addition to base HOP_MS. */
  extraLatencyMs?: number;
  /** Random ±ms latency jitter applied per packet on this edge. */
  jitterMs?: number;
  /** Packet drop probability (0–100%) injected on this edge. */
  dropRate?: number;
};

/**
 * Versioned top-level document representing an entire system sketch.
 * Persisted under a single localStorage key (`design.v2`) so canvas state
 * and simulation state can never drift apart.
 */
export type DesignDoc = {
  version: 2;
  nodes: Node<ComponentData>[];
  edges: Edge<EdgeData>[];
};

/**
 * Current operating mode of the canvas.
 * - "Design": graph, config, and code are editable; no workers are running.
 * - "Simulate": workers are executing; graph edits and code edits are locked.
 */
export type CanvasMode = "Design" | "Simulate";
