/**
 * @file nodeFactory.ts
 * @description Pure factory functions for creating React Flow nodes and edges
 * from component templates, plus unique technical-name generation.
 *
 * Unlike the legacy ComponentUIHelper, this module never touches SimulationEngine;
 * it only produces plain serializable data for the DesignDoc.
 */

import type { Edge, Node } from "@xyflow/react";
import type { Template } from "../../Library/types";
import type { ComponentData, EdgeData } from "../../Types/design";
import { CustomComponentDimensions } from "./ComponentUIConstants";

/**
 * Convert a human-readable label (e.g. "Web Client", "Server / API") into a
 * unique snake_case technical name (e.g. "web_client", "web_client_2").
 *
 * @param label - User-facing component label.
 * @param existingIds - All node IDs currently on the canvas.
 * @param currentId - Optional ID of the node being renamed (excluded from collision check).
 */
export function toTechnicalName(
  label: string,
  existingIds: Iterable<string>,
  currentId?: string,
): string {
  const base =
    label
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "_")
      .replace(/^_+|_+$/g, "") || "component";

  const taken = new Set<string>();
  for (const id of existingIds) {
    if (id !== currentId) taken.add(id);
  }

  if (!taken.has(base)) return base;

  let suffix = 2;
  while (taken.has(`${base}_${suffix}`)) {
    suffix += 1;
  }
  return `${base}_${suffix}`;
}

/**
 * Create a new editable React Flow node by copying a template's code,
 * config schema, and default config values, with a unique technical ID.
 */
export function createNodeFromTemplate(
  template: Template,
  position: { x: number; y: number },
  existingNodes: Node<ComponentData>[],
): Node<ComponentData> {
  const id = toTechnicalName(
    template.name,
    existingNodes.map((n) => n.id),
  );

  // Build initial config values from the template's schema defaults.
  const config: Record<string, number | string | boolean> = {};
  for (const param of template.configSchema) {
    config[param.key] = param.default;
  }

  return {
    id,
    type: "componentNode",
    position,
    zIndex: 2,
    data: {
      id,
      label: template.name,
      code: template.code,
      templateId: template.id,
      config,
      // Clone schema so each node owns its own copy.
      configSchema: template.configSchema.map((p) => ({ ...p })),
    },
    style:
      template.id === "display"
        ? { width: 320, height: 260 }
        : {
            width: CustomComponentDimensions.width,
            height: CustomComponentDimensions.height,
          },
  };
}

/**
 * Create a directed React Flow edge between `source` and `target`,
 * preserving which side handles (`left`, `right`, `top`, `bottom`) were connected.
 */
export function createEdge(
  source: string,
  target: string,
  sourceHandle = "right",
  targetHandle = "left",
): Edge<EdgeData> {
  return {
    id: `e-${source}-${target}`,
    source,
    target,
    sourceHandle,
    targetHandle,
    type: "messageEdge",
    zIndex: 1,
    data: {
      from: source,
      to: target,
    },
  };
}

/**
 * Create a visual-only parent-child Group Box node (no simulation logic).
 */
export function createGroupNode(
  position: { x: number; y: number },
  existingNodes: Node<ComponentData>[],
  options?: { label?: string; width?: number; height?: number; color?: string },
): Node<ComponentData> {
  const label = options?.label ?? "Group";
  const id = toTechnicalName(
    label,
    existingNodes.map((n) => n.id),
  );

  return {
    id,
    type: "groupNode",
    position,
    zIndex: -10,
    data: {
      id,
      label,
      code: "",
      templateId: "group",
      color: options?.color ?? "#3B82F6",
      config: {},
      configSchema: [],
    },
    style: {
      width: options?.width ?? 360,
      height: options?.height ?? 240,
    },
  };
}

/**
 * Create a visual-only Text Annotation node (no simulation logic).
 */
export function createTextNode(
  position: { x: number; y: number },
  existingNodes: Node<ComponentData>[],
  initialText = "Double-click to edit text",
): Node<ComponentData> {
  const id = toTechnicalName(
    "note",
    existingNodes.map((n) => n.id),
  );

  return {
    id,
    type: "textNode",
    position,
    data: {
      id,
      label: initialText,
      code: "",
      templateId: "text",
      color: "#0F172A",
      config: {},
      configSchema: [],
    },
    style: {
      width: 200,
      height: 60,
    },
  };
}
