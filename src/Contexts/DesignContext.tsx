/**
 * @file DesignContext.tsx
 * @description React context providing shared canvas actions (`dispatch`,
 * `mode`, `openInspector`) to custom React Flow nodes and edges without
 * prop-drilling through React Flow's node/edge data objects.
 */

import { createContext, useContext, type Dispatch } from "react";
import type { DesignAction } from "../Components/designReducer";
import type { CanvasMode } from "../Types/design";

/**
 * Value exposed by DesignContextProvider to descendant canvas components.
 */
export type DesignContextValue = {
  /** Dispatch actions to the unified designReducer (nodes + edges). */
  dispatch: Dispatch<DesignAction>;
  /** Current canvas mode ("Design" or "Simulate"). */
  mode: CanvasMode;
  /** Open or toggle the right-hand InspectorPanel for a given node ID. */
  openInspector: (nodeId: string) => void;
  /** Open a Display node's sandboxed iframe in a larger floating pop-out window. */
  popoutDisplay: (nodeId: string) => void;
  /** Select a request trace (by clicking a moving packet pill or a row in TraceDrawer). */
  selectTrace: (traceId: string) => void;
  /** Set of edge keys ("source->target") belonging to the currently inspected trace. */
  highlightedEdges: Set<string>;
  /** Incremented on Restart so Display iframes reload cleanly. */
  simRunKey: number;
  /** Number of currently selected nodes (used to hide per-node toolbars during multi-select). */
  selectedNodeCount: number;
};

const DesignContext = createContext<DesignContextValue | null>(null);

/** Provider wrapper rendered at the root of Flow.tsx. */
export const DesignContextProvider = DesignContext.Provider;

/**
 * Hook for accessing `dispatch`, `mode`, and `openInspector` inside
 * ComponentNode, MessageEdge, and InspectorPanel.
 */
// eslint-disable-next-line react-refresh/only-export-components
export function useDesignContext(): DesignContextValue {
  const ctx = useContext(DesignContext);
  if (!ctx) {
    throw new Error("useDesignContext must be used within DesignContextProvider");
  }
  return ctx;
}
