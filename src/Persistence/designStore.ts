/**
 * @file designStore.ts
 * @description Single-key localStorage persistence for the DesignDoc,
 * including automatic one-time migration from the legacy two-key format
 * (`designSystem` + `engine` + per-component keys).
 */

import type { Edge, Node } from "@xyflow/react";
import type { ComponentData, DesignDoc, EdgeData } from "../Types/design";

const STORAGE_KEY = "design.v2";
const LEGACY_CANVAS_KEY = "designSystem";
const LEGACY_ENGINE_KEY = "engine";

const EMPTY_DESIGN: DesignDoc = {
  version: 2,
  nodes: [],
  edges: [],
};

/**
 * Load the saved DesignDoc from localStorage.
 * If only legacy v1 keys exist, migrates them into `design.v2` and cleans up
 * the old keys automatically.
 */
export function loadDesign(): DesignDoc {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as DesignDoc;
      if (parsed && parsed.version === 2 && Array.isArray(parsed.nodes)) {
        return parsed;
      }
    }

    // Attempt one-time migration from the legacy two-key layout.
    const legacyCanvasRaw = localStorage.getItem(LEGACY_CANVAS_KEY);
    if (legacyCanvasRaw) {
      const migrated = migrateLegacyDesign(legacyCanvasRaw);
      saveDesign(migrated);
      return migrated;
    }
  } catch (err) {
    console.error("Failed to load design from localStorage:", err);
  }

  return EMPTY_DESIGN;
}

/**
 * Persist the entire DesignDoc under the single `design.v2` key.
 */
export function saveDesign(doc: DesignDoc): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(doc));
  } catch (err) {
    console.error("Failed to save design to localStorage:", err);
  }
}

/**
 * Remove the saved DesignDoc from localStorage.
 */
export function clearDesign(): void {
  localStorage.removeItem(STORAGE_KEY);
}

/**
 * Convert legacy `designSystem` + `engine` localStorage entries into a v2 DesignDoc
 * and delete the old keys so migration only runs once.
 */
function migrateLegacyDesign(legacyCanvasRaw: string): DesignDoc {
  const legacyCanvas = JSON.parse(legacyCanvasRaw) as {
    nodes?: Array<Node<Partial<ComponentData>>>;
    edges?: Array<Edge<Partial<EdgeData>>>;
  };

  // Pull component code from the legacy `engine` key if present.
  const codeById = new Map<string, string>();
  const legacyEngineRaw = localStorage.getItem(LEGACY_ENGINE_KEY);
  if (legacyEngineRaw) {
    try {
      const legacyEngine = JSON.parse(legacyEngineRaw) as {
        components?: Array<{ id: string; code?: string }>;
      };
      for (const comp of legacyEngine.components ?? []) {
        if (comp.id && typeof comp.code === "string") {
          codeById.set(comp.id, comp.code);
        }
      }
    } catch {
      // Ignore malformed legacy engine JSON.
    }
  }

  const migratedNodes: Node<ComponentData>[] = (legacyCanvas.nodes ?? []).map(
    (node) => {
      const id = node.id;
      const code = codeById.get(id) ?? node.data?.code ?? "";
      // Clean up any legacy per-component key saved under the node's ID.
      localStorage.removeItem(id);

      return {
        ...node,
        type: "componentNode",
        data: {
          id,
          label: node.data?.label ?? `Component ${id}`,
          code,
          templateId: "custom",
          config: {},
          configSchema: [],
        },
      };
    },
  );

  const migratedEdges: Edge<EdgeData>[] = (legacyCanvas.edges ?? []).map(
    (edge) => ({
      ...edge,
      type: "messageEdge",
      data: {
        from: edge.source,
        to: edge.target,
      },
    }),
  );

  localStorage.removeItem(LEGACY_CANVAS_KEY);
  localStorage.removeItem(LEGACY_ENGINE_KEY);

  return {
    version: 2,
    nodes: migratedNodes,
    edges: migratedEdges,
  };
}
