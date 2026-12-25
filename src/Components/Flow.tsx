/**
 * @file Flow.tsx
 * @description Main interactive canvas component.
 *
 * Owns the unified `designReducer` state (the single source of truth for nodes
 * and edges), autosaves changes to localStorage on a 1 s debounce, wires
 * drag-and-drop from LibraryPanel, subscribes to Engine logs, and coordinates
 * Run/Stop transitions between Design mode and Simulate mode.
 */

import {
  Background,
  ConnectionMode,
  Controls,
  MiniMap,
  ReactFlow,
  SelectionMode,
  useReactFlow,
  type Connection,
  type Edge,
  type EdgeChange,
  type Node,
  type NodeChange,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { useCallback, useEffect, useMemo, useReducer, useState } from "react";
import { MdDeleteOutline } from "react-icons/md";
import { DesignContextProvider } from "../Contexts/DesignContext";
import { getTemplate } from "../Library";
import type { SystemExample } from "../Library/examples";
import type { Template } from "../Library/types";
import {
  deleteUserTemplate,
  loadUserTemplates,
  saveUserTemplate,
} from "../Library/userTemplates";
import { clearDesign, loadDesign, saveDesign } from "../Persistence/designStore";
import {
  deleteSavedCanvas,
  getActiveCanvasName,
  loadSavedCanvases,
  saveCanvasToLibrary,
  setActiveCanvasNameStore,
  type SavedCanvas,
} from "../Persistence/savedCanvases";
import { Engine } from "../Simulation/engineInstance";
import type { CanvasMode, ComponentData, EdgeData } from "../Types/design";
import type { LogEntry, SimControlEvent, TraceRecord } from "../Types/protocol";
import { ApiDocsModal } from "./ApiDocsModal";
import ComponentNode from "./ComponentNode";
import { historyReducer } from "./designReducer";
import { EdgeInspectorPopover } from "./EdgeInspectorPopover";
import GroupNode from "./GroupNode";
import { InspectorPanel } from "./InspectorPanel";
import { LibraryPanel } from "./LibraryPanel";
import { LogViewer } from "./LogViewer";
import MessageEdge from "./MessageEdge";
import { PacketInspector } from "./PacketInspector";
import TextNode from "./TextNode";
import Toast from "./Toast";
import { Toolbar } from "./Toolbar";
import { TraceDrawer } from "./TraceDrawer";
import { autoLayoutNodes } from "./utils/autoLayout";
import { CustomComponentDimensions } from "./utils/ComponentUIConstants";
import {
  createEdge,
  createNodeFromTemplate,
  createTextNode,
} from "./utils/nodeFactory";

/**
 * Defined outside the component so React Flow receives stable object references
 * and does not unmount/remount nodes and edges on every render.
 */
const nodeTypes = {
  componentNode: ComponentNode,
  groupNode: GroupNode,
  textNode: TextNode,
};

const edgeTypes = {
  messageEdge: MessageEdge,
};

const MAX_LOGS = 500;

/**
 * Top-level System Sketch Simulator workspace.
 */
export default function Flow() {
  const { screenToFlowPosition, fitView } = useReactFlow();

  // Initialize canvas state once from localStorage with Undo/Redo history stack.
  const [history, dispatch] = useReducer(historyReducer, undefined, () => {
    const loaded = loadDesign();
    return {
      past: [],
      present: { nodes: loaded.nodes, edges: loaded.edges },
      future: [],
    };
  });
  const design = history.present;
  const canUndo = history.past.length > 0;
  const canRedo = history.future.length > 0;

  const [mode, setMode] = useState<CanvasMode>("Design");
  const [snapToGrid, setSnapToGrid] = useState(false);
  const [simRunKey, setSimRunKey] = useState(0);
  const [paused, setPaused] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [showLogs, setShowLogs] = useState(false);
  const [showTraces, setShowTraces] = useState(false);
  const [showApiDocs, setShowApiDocs] = useState(false);
  const [drawGroupMode, setDrawGroupMode] = useState(false);
  const [drawRect, setDrawRect] = useState<{
    startX: number;
    startY: number;
    curX: number;
    curY: number;
  } | null>(null);
  const [selectedNodeId, setSelectedNodeId] = useState<string | undefined>();
  const [selectedEdgeId, setSelectedEdgeId] = useState<string | undefined>();
  const [selectedTraceId, setSelectedTraceId] = useState<string | undefined>();
  const [contextMenu, setContextMenu] = useState<{
    x: number;
    y: number;
    nodeIds: string[];
    edgeId?: string;
  } | null>(null);
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [traces, setTraces] = useState<TraceRecord[]>([]);
  const [userTemplates, setUserTemplates] = useState<Template[]>(() =>
    loadUserTemplates(),
  );
  const [savedCanvases, setSavedCanvases] = useState<SavedCanvas[]>(() =>
    loadSavedCanvases(),
  );
  const [activeCanvasName, setActiveCanvasName] = useState<string>(() =>
    getActiveCanvasName(),
  );

  const selectedNode = design.nodes.find((n) => n.id === selectedNodeId);
  const selectedNodeCount = design.nodes.filter((n) => n.selected).length;
  const selectedEdge = design.edges.find((e) => e.id === selectedEdgeId);
  const selectedTrace = traces.find((t) => t.traceId === selectedTraceId);
  const isSimulating = mode === "Simulate";

  // Build the set of highlighted edge keys ("a->b") for the currently inspected trace.
  const highlightedEdges = useMemo(() => {
    const set = new Set<string>();
    if (!selectedTrace) return set;
    for (const hop of selectedTrace.hops) {
      set.add(`${hop.from}->${hop.to}`);
    }
    return set;
  }, [selectedTrace]);

  // Node IDs whose traces belong in the "Client Requests" section of TraceDrawer.
  const clientOriginIds = useMemo(() => {
    const set = new Set<string>();
    for (const n of design.nodes) {
      if (n.data.templateId === "display" || n.data.templateId === "client") {
        set.add(n.id);
      }
    }
    return set;
  }, [design.nodes]);

  // Subscribe to Engine logs, request traces, and pause/speed control events once on mount.
  useEffect(() => {
    const unsubLog = Engine.bus.on<LogEntry>("log", (entry) => {
      setLogs((prev) => {
        const next = [...prev, entry];
        return next.length > MAX_LOGS ? next.slice(next.length - MAX_LOGS) : next;
      });
    });

    const unsubTrace = Engine.bus.on<TraceRecord>("trace", (record) => {
      setTraces((prev) => {
        const idx = prev.findIndex((t) => t.traceId === record.traceId);
        if (idx >= 0) {
          const copy = [...prev];
          copy[idx] = record;
          return copy;
        }
        return [record, ...prev].slice(0, 100);
      });
    });

    const unsubControl = Engine.bus.on<SimControlEvent>("control", (ctrl) => {
      setPaused(ctrl.paused);
      setSpeed(ctrl.speed);
    });

    return () => {
      unsubLog();
      unsubTrace();
      unsubControl();
    };
  }, []);

  // Debounced autosave (1000 ms) whenever nodes or edges change.
  useEffect(() => {
    const timer = setTimeout(() => {
      saveDesign({ version: 2, nodes: design.nodes, edges: design.edges });
    }, 1000);
    return () => clearTimeout(timer);
  }, [design.nodes, design.edges]);

  // Cancel draw-group mode when pressing Escape.
  useEffect(() => {
    if (!drawGroupMode) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setDrawGroupMode(false);
        setDrawRect(null);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [drawGroupMode]);

  // Keyboard shortcuts: Ctrl+Z (Undo), Ctrl+Y / Ctrl+Shift+Z (Redo),
  // Ctrl+D (Clone selected component), Space (Pause/Resume simulation).
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable ||
          target.closest(".monaco-editor"))
      ) {
        return;
      }

      const mod = e.ctrlKey || e.metaKey;

      if (mod && e.key.toLowerCase() === "z" && !e.shiftKey) {
        if (!isSimulating) {
          e.preventDefault();
          dispatch({ type: "history/undo" });
        }
        return;
      }

      if (
        (mod && e.key.toLowerCase() === "y") ||
        (mod && e.shiftKey && e.key.toLowerCase() === "z")
      ) {
        if (!isSimulating) {
          e.preventDefault();
          dispatch({ type: "history/redo" });
        }
        return;
      }

      if (mod && e.key.toLowerCase() === "d") {
        if (!isSimulating) {
          const selectedComp = design.nodes.find(
            (n) => n.selected && n.type === "componentNode",
          );
          if (selectedComp) {
            e.preventDefault();
            dispatch({ type: "node/clone", id: selectedComp.id });
          }
        }
        return;
      }

      if (e.code === "Space" && isSimulating) {
        e.preventDefault();
        Engine.setPaused(!paused);
        return;
      }

      // Delete the currently inspected edge on Delete / Backspace even if React Flow lost focus.
      if (
        !isSimulating &&
        selectedEdgeId &&
        (e.key === "Delete" || e.key === "Backspace")
      ) {
        e.preventDefault();
        dispatch({ type: "edge/delete", id: selectedEdgeId });
        setSelectedEdgeId(undefined);
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [design.nodes, isSimulating, paused, selectedEdgeId]);

  // Stop any running workers if Flow ever unmounts.
  useEffect(() => {
    return () => {
      Engine.stop();
    };
  }, []);

  const openInspector = useCallback((id: string) => {
    setSelectedEdgeId(undefined);
    setSelectedNodeId((current) => (current === id ? undefined : id));
  }, []);

  const onEdgeClick = useCallback(
    (_event: React.MouseEvent, edge: Edge<EdgeData>) => {
      setContextMenu(null);
      setSelectedNodeId(undefined);
      setSelectedEdgeId((current) => (current === edge.id ? undefined : edge.id));
    },
    [],
  );

  // Open a right-click context menu over a multi-selection rectangle to bulk-delete.
  const onSelectionContextMenu = useCallback(
    (event: React.MouseEvent, nodes: Node<ComponentData>[]) => {
      if (isSimulating || nodes.length === 0) return;
      event.preventDefault();
      setContextMenu({
        x: event.clientX,
        y: event.clientY,
        nodeIds: nodes.map((n) => n.id),
      });
    },
    [isSimulating],
  );

  // Also open the context menu when right-clicking directly on a node (deletes all selected if multi-selected).
  const onNodeContextMenu = useCallback(
    (event: React.MouseEvent, node: Node<ComponentData>) => {
      if (isSimulating) return;
      event.preventDefault();
      const selectedIds = design.nodes
        .filter((n) => n.selected)
        .map((n) => n.id);
      const nodeIds =
        selectedIds.includes(node.id) && selectedIds.length > 0
          ? selectedIds
          : [node.id];
      setContextMenu({ x: event.clientX, y: event.clientY, nodeIds });
    },
    [design.nodes, isSimulating],
  );

  const onEdgeContextMenu = useCallback(
    (event: React.MouseEvent, edge: Edge<EdgeData>) => {
      if (isSimulating) return;
      event.preventDefault();
      setContextMenu({
        x: event.clientX,
        y: event.clientY,
        nodeIds: [],
        edgeId: edge.id,
      });
    },
    [isSimulating],
  );

  const handleDeleteContextNodes = useCallback(() => {
    if (!contextMenu) return;
    if (contextMenu.edgeId) {
      dispatch({ type: "edge/delete", id: contextMenu.edgeId });
      if (selectedEdgeId === contextMenu.edgeId) {
        setSelectedEdgeId(undefined);
      }
      setContextMenu(null);
      return;
    }
    for (const id of contextMenu.nodeIds) {
      dispatch({ type: "node/delete", id });
    }
    if (selectedNodeId && contextMenu.nodeIds.includes(selectedNodeId)) {
      setSelectedNodeId(undefined);
    }
    setContextMenu(null);
  }, [contextMenu, selectedEdgeId, selectedNodeId]);

  const handleAddText = useCallback(() => {
    if (isSimulating) return;
    const position = screenToFlowPosition({
      x: window.innerWidth / 2 - 100,
      y: window.innerHeight / 2 - 30,
    });
    const textNode = createTextNode(position, design.nodes);
    dispatch({ type: "node/add", node: textNode });
  }, [design.nodes, isSimulating, screenToFlowPosition]);

  // Attach/detach dragged nodes to/from a GroupNode based on center-point overlap.
  const onNodeDragStop = useCallback(
    (_event: unknown, dragged: Node<ComponentData>) => {
      if (isSimulating || dragged.type === "groupNode") return;

      const byId = new Map(design.nodes.map((n) => [n.id, n]));
      const currentParent = dragged.parentId
        ? byId.get(dragged.parentId)
        : undefined;

      // Compute dragged node's absolute world position and center point.
      const absX = currentParent
        ? currentParent.position.x + dragged.position.x
        : dragged.position.x;
      const absY = currentParent
        ? currentParent.position.y + dragged.position.y
        : dragged.position.y;
      const w = Number(dragged.measured?.width ?? dragged.style?.width ?? 160);
      const h = Number(dragged.measured?.height ?? dragged.style?.height ?? 72);
      const cx = absX + w / 2;
      const cy = absY + h / 2;

      // Find if the node's center now falls inside any GroupNode.
      const targetGroup = design.nodes.find((n) => {
        if (n.type !== "groupNode") return false;
        const gw = Number(n.measured?.width ?? n.style?.width ?? 360);
        const gh = Number(n.measured?.height ?? n.style?.height ?? 240);
        return (
          cx >= n.position.x &&
          cx <= n.position.x + gw &&
          cy >= n.position.y &&
          cy <= n.position.y + gh
        );
      });

      const nextParentId = targetGroup?.id;
      if (nextParentId === dragged.parentId) return;

      const newPosition = targetGroup
        ? { x: absX - targetGroup.position.x, y: absY - targetGroup.position.y }
        : { x: absX, y: absY };

      dispatch({
        type: "group/reparent",
        nodeId: dragged.id,
        newParentId: nextParentId,
        newPosition,
      });
    },
    [design.nodes, isSimulating],
  );

  const onNodesChange = useCallback(
    (changes: NodeChange<Node<ComponentData>>[]) => {
      // Block node deletions while simulating.
      const filtered = isSimulating
        ? changes.filter((c) => c.type !== "remove")
        : changes;
      if (filtered.length > 0) {
        dispatch({ type: "nodes/change", changes: filtered });
      }
    },
    [isSimulating],
  );

  const onEdgesChange = useCallback(
    (changes: EdgeChange<Edge<EdgeData>>[]) => {
      // Block edge deletions while simulating.
      const filtered = isSimulating
        ? changes.filter((c) => c.type !== "remove")
        : changes;
      if (filtered.length > 0) {
        dispatch({ type: "edges/change", changes: filtered });
      }
    },
    [isSimulating],
  );

  const onConnect = useCallback(
    (params: Connection) => {
      if (isSimulating) return;
      if (!params.source || !params.target) return;
      // Ignore self-loops.
      if (params.source === params.target) return;

      const edge = createEdge(
        params.source,
        params.target,
        params.sourceHandle ?? undefined,
        params.targetHandle ?? undefined,
      );
      dispatch({ type: "edge/add", edge });
    },
    [isSimulating],
  );

  // Add a template at the center of the current viewport (with slight stagger so stacked clicks are visible).
  const handleAddTemplate = useCallback(
    (template: Template) => {
      if (isSimulating) return;
      const jitter = (design.nodes.length % 5) * 20;
      const position = screenToFlowPosition({
        x: window.innerWidth / 2 - CustomComponentDimensions.width / 2 + jitter,
        y: window.innerHeight / 2 - CustomComponentDimensions.height / 2 + jitter,
      });
      const node = createNodeFromTemplate(template, position, design.nodes);
      dispatch({ type: "node/add", node });
    },
    [design.nodes, isSimulating, screenToFlowPosition],
  );

  // Support dragging a template card from LibraryPanel onto the canvas.
  const handleDragOver = useCallback((event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.dataTransfer.dropEffect = "move";
  }, []);

  const handleDrop = useCallback(
    (event: React.DragEvent<HTMLDivElement>) => {
      event.preventDefault();
      if (isSimulating) return;

      const annotateType = event.dataTransfer.getData("application/x-annotate-type");
      if (annotateType === "text") {
        const position = screenToFlowPosition({
          x: event.clientX - 100,
          y: event.clientY - 30,
        });
        dispatch({ type: "node/add", node: createTextNode(position, design.nodes) });
        return;
      }

      const templateId = event.dataTransfer.getData("application/x-template-id");
      if (!templateId) return;

      const template = getTemplate(templateId);
      const position = screenToFlowPosition({
        x: event.clientX - CustomComponentDimensions.width / 2,
        y: event.clientY - CustomComponentDimensions.height / 2,
      });
      const node = createNodeFromTemplate(template, position, design.nodes);
      dispatch({ type: "node/add", node });
    },
    [design.nodes, isSimulating, screenToFlowPosition],
  );

  const handleToggleRun = useCallback(() => {
    if (mode === "Design") {
      setTraces([]);
      setSelectedTraceId(undefined);
      Engine.load({ version: 2, nodes: design.nodes, edges: design.edges });
      Engine.start();
      // Remount Display iframes so Targets()/TargetInfo() are seeded synchronously on Run.
      setSimRunKey((k) => k + 1);
      setMode("Simulate");
    } else {
      Engine.stop();
      setMode("Design");
    }
  }, [design.edges, design.nodes, mode]);

  const handleRestart = useCallback(() => {
    setLogs([]);
    setTraces([]);
    setSelectedTraceId(undefined);
    Engine.load({ version: 2, nodes: design.nodes, edges: design.edges });
    Engine.start();
    setSimRunKey((k) => k + 1);
    setMode("Simulate");
    Toast.Success({ title: "Simulation restarted" });
  }, [design.edges, design.nodes]);

  const handleAutoLayout = useCallback(() => {
    if (isSimulating) return;
    const laidOut = autoLayoutNodes(design.nodes, design.edges);
    dispatch({
      type: "design/replace",
      state: { nodes: laidOut, edges: design.edges },
    });
    requestAnimationFrame(() => {
      void fitView({ padding: 0.2, duration: 300 });
    });
  }, [design.edges, design.nodes, fitView, isSimulating]);

  const handleChaosRandomCrash = useCallback(() => {
    const victim = Engine.killRandomNode();
    if (victim) {
      Toast.Error({ title: `Chaos: Crashed '${victim}'` });
    } else {
      Toast.Error({ title: "No alive workers left to crash" });
    }
  }, []);

  const handleChaosPartition = useCallback(() => {
    Engine.applyGlobalEdgeChaos(
      { extraLatencyMs: 800, jitterMs: 100, dropRate: 50 },
      "Network Partition (50% drop, +800ms)",
    );
    Toast.Error({ title: "Chaos: Network Partition active" });
  }, []);

  const handleChaosSlowMobile = useCallback(() => {
    Engine.applyGlobalEdgeChaos(
      { extraLatencyMs: 300, jitterMs: 100, dropRate: 5 },
      "3G Mobile Everywhere (+300ms ±100ms, 5% drop)",
    );
    Toast.Error({ title: "Chaos: 3G Mobile applied to all edges" });
  }, []);

  const handleChaosHealAll = useCallback(() => {
    Engine.healAllChaos();
    Toast.Success({ title: "Healed all faults & revived dead nodes" });
  }, []);

  const handleSave = useCallback(
    (name: string, saveMode: "replace" | "new") => {
      const doc = {
        version: 2 as const,
        nodes: design.nodes,
        edges: design.edges,
      };
      saveDesign(doc);
      const saved = saveCanvasToLibrary(name, doc, saveMode);
      setActiveCanvasName(saved.name);
      setActiveCanvasNameStore(saved.name);
      setSavedCanvases(loadSavedCanvases());
      Toast.Success({
        title:
          saveMode === "replace"
            ? `Updated '${saved.name}'`
            : `Saved '${saved.name}' to Library`,
      });
    },
    [design.edges, design.nodes],
  );

  const handleLoadSavedCanvas = useCallback(
    (canvas: SavedCanvas) => {
      if (isSimulating) return;
      dispatch({
        type: "design/replace",
        state: { nodes: canvas.doc.nodes, edges: canvas.doc.edges },
      });
      setActiveCanvasName(canvas.name);
      setActiveCanvasNameStore(canvas.name);
      setSelectedNodeId(undefined);
      setSelectedEdgeId(undefined);
      setSelectedTraceId(undefined);
      Toast.Success({ title: `Loaded '${canvas.name}'` });
    },
    [isSimulating],
  );

  const handleDeleteSavedCanvas = useCallback((id: string) => {
    deleteSavedCanvas(id);
    setSavedCanvases(loadSavedCanvases());
  }, []);

  const handleClear = useCallback(() => {
    if (isSimulating) return;
    clearDesign();
    setActiveCanvasName("");
    setActiveCanvasNameStore("");
    dispatch({ type: "design/clear" });
    setSelectedNodeId(undefined);
    setSelectedEdgeId(undefined);
    setSelectedTraceId(undefined);
    Toast.Success({ title: "Cleared Successfully" });
  }, [isSimulating]);

  const handleSaveAsTemplate = useCallback((node: Node<ComponentData>) => {
    const name = window.prompt("Template name:", node.data.label);
    if (!name || !name.trim()) return;

    const baseTemplate = getTemplate(node.data.templateId);
    saveUserTemplate({
      name: name.trim(),
      description: `Saved from ${node.data.label}`,
      code: node.data.code,
      configSchema: node.data.configSchema,
      color: node.data.color ?? baseTemplate.color,
      iconKey: node.data.iconKey ?? baseTemplate.id,
    });
    setUserTemplates(loadUserTemplates());
    Toast.Success({ title: `Saved template '${name.trim()}'` });
  }, []);

  const handleDeleteUserTemplate = useCallback((id: string) => {
    deleteUserTemplate(id);
    setUserTemplates(loadUserTemplates());
  }, []);

  const handleLoadExample = useCallback(
    (example: SystemExample) => {
      if (isSimulating) return;
      const doc = example.build();
      dispatch({
        type: "design/replace",
        state: { nodes: doc.nodes, edges: doc.edges },
      });
      setSelectedNodeId(undefined);
      setSelectedEdgeId(undefined);
      Toast.Success({ title: `Loaded example: ${example.name}` });
      requestAnimationFrame(() => {
        void fitView({ padding: 0.15, duration: 300 });
      });
    },
    [fitView, isSimulating],
  );

  const selectTrace = useCallback((traceId: string) => {
    setSelectedEdgeId(undefined);
    setSelectedTraceId(traceId);
  }, []);

  const contextValue = useMemo(
    () => ({
      dispatch,
      mode,
      openInspector,
      selectTrace,
      highlightedEdges,
      simRunKey,
      selectedNodeCount,
    }),
    [
      mode,
      openInspector,
      selectTrace,
      highlightedEdges,
      simRunKey,
      selectedNodeCount,
    ],
  );

  return (
    <DesignContextProvider value={contextValue}>
      <div
        style={{ width: "100vw", height: "100vh" }}
        onDragOver={handleDragOver}
        onDrop={handleDrop}
      >
        <ReactFlow
          nodes={design.nodes}
          edges={design.edges}
          onNodesChange={onNodesChange}
          onEdgesChange={onEdgesChange}
          onNodeDragStop={onNodeDragStop}
          onConnect={onConnect}
          onEdgeClick={onEdgeClick}
          onEdgeContextMenu={onEdgeContextMenu}
          onSelectionContextMenu={onSelectionContextMenu}
          onNodeContextMenu={onNodeContextMenu}
          onPaneClick={() => {
            setContextMenu(null);
            setSelectedEdgeId(undefined);
          }}
          nodeTypes={nodeTypes}
          edgeTypes={edgeTypes}
          connectionMode={ConnectionMode.Loose}
          defaultEdgeOptions={{ zIndex: 0 }}
          nodesConnectable={!isSimulating}
          snapToGrid={snapToGrid}
          snapGrid={[20, 20]}
          selectionKeyCode="Control"
          multiSelectionKeyCode="Control"
          selectionMode={SelectionMode.Partial}
          deleteKeyCode={isSimulating ? null : ["Delete", "Backspace"]}
          panActivationKeyCode={null}
          defaultViewport={{ x: 0, y: 0, zoom: 1 }}
        >
          <Background bgColor="#F1F5F9" />

          {!showTraces && <Controls position="bottom-left" />}

          {!selectedEdge && !selectedTrace && (
            <MiniMap
              position="bottom-right"
              pannable
              zoomable
              nodeColor={(n) => {
                if (n.type === "groupNode") return "#CBD5E1";
                if (n.type === "textNode") return "#94A3B8";
                const data = n.data as ComponentData | undefined;
                return data?.color ?? getTemplate(data?.templateId ?? "custom").color;
              }}
            />
          )}

          <LibraryPanel
            mode={mode}
            drawGroupMode={drawGroupMode}
            userTemplates={userTemplates}
            savedCanvases={savedCanvases}
            onAddTemplate={handleAddTemplate}
            onDeleteUserTemplate={handleDeleteUserTemplate}
            onLoadSavedCanvas={handleLoadSavedCanvas}
            onDeleteSavedCanvas={handleDeleteSavedCanvas}
            onToggleDrawGroup={() => setDrawGroupMode((prev) => !prev)}
            onAddText={handleAddText}
          />

          <Toolbar
            mode={mode}
            paused={paused}
            speed={speed}
            canUndo={canUndo}
            canRedo={canRedo}
            snapToGrid={snapToGrid}
            showLogs={showLogs}
            showTraces={showTraces}
            onToggleRun={handleToggleRun}
            onRestart={handleRestart}
            onTogglePause={() => Engine.setPaused(!paused)}
            onChangeSpeed={(s) => Engine.setSpeed(s)}
            onUndo={() => dispatch({ type: "history/undo" })}
            onRedo={() => dispatch({ type: "history/redo" })}
            onToggleSnapToGrid={() => setSnapToGrid((prev) => !prev)}
            onAutoLayout={handleAutoLayout}
            onChaosRandomCrash={handleChaosRandomCrash}
            onChaosPartition={handleChaosPartition}
            onChaosSlowMobile={handleChaosSlowMobile}
            onChaosHealAll={handleChaosHealAll}
            savedCanvasNames={savedCanvases.map((c) => c.name)}
            activeCanvasName={activeCanvasName}
            onSave={handleSave}
            onClear={handleClear}
            onToggleLogs={() => setShowLogs((prev) => !prev)}
            onToggleTraces={() => setShowTraces((prev) => !prev)}
            onOpenApiDocs={() => setShowApiDocs(true)}
            onLoadExample={handleLoadExample}
          />

          {selectedNode && (
            <InspectorPanel
              key={selectedNode.id}
              node={selectedNode}
              onClose={() => setSelectedNodeId(undefined)}
              onSaveAsTemplate={handleSaveAsTemplate}
            />
          )}

          {selectedEdge && (
            <EdgeInspectorPopover
              edge={selectedEdge}
              mode={mode}
              onUpdate={(patch) =>
                dispatch({ type: "edge/update", id: selectedEdge.id, patch })
              }
              onDelete={() => {
                dispatch({ type: "edge/delete", id: selectedEdge.id });
                setSelectedEdgeId(undefined);
              }}
              onClose={() => setSelectedEdgeId(undefined)}
            />
          )}

          {selectedTrace && (
            <PacketInspector
              trace={selectedTrace}
              onDrop={(id) => Engine.dropTrace(id)}
              onClose={() => setSelectedTraceId(undefined)}
            />
          )}

          {showTraces && (
            <TraceDrawer
              traces={traces}
              clientOriginIds={clientOriginIds}
              selectedTraceId={selectedTraceId}
              onSelect={selectTrace}
              onClear={() => {
                setTraces([]);
                setSelectedTraceId(undefined);
              }}
              onClose={() => setShowTraces(false)}
            />
          )}

          {contextMenu && !isSimulating && (
            <div
              style={{ left: contextMenu.x, top: contextMenu.y }}
              className="fixed z-50 bg-white rounded-md shadow-xl border border-slate-200 py-1 min-w-44"
            >
              <button
                type="button"
                onClick={handleDeleteContextNodes}
                className="w-full px-3 py-1.5 text-left text-xs font-semibold text-red-600 hover:bg-red-50 flex flex-row items-center gap-2 cursor-pointer"
              >
                <MdDeleteOutline size={16} />
                <span>
                  {contextMenu.edgeId
                    ? "Delete edge"
                    : contextMenu.nodeIds.length > 1
                      ? `Delete ${contextMenu.nodeIds.length} selected components`
                      : "Delete component"}
                </span>
              </button>
            </div>
          )}

          {/* Crosshair draw-a-box overlay for creating a Group Box around components */}
          {drawGroupMode && !isSimulating && (
            <div
              className="fixed inset-0 z-30 cursor-crosshair select-none"
              onMouseDown={(e) => {
                if (e.button !== 0) return;
                setDrawRect({
                  startX: e.clientX,
                  startY: e.clientY,
                  curX: e.clientX,
                  curY: e.clientY,
                });
              }}
              onMouseMove={(e) => {
                if (!drawRect) return;
                setDrawRect({
                  ...drawRect,
                  curX: e.clientX,
                  curY: e.clientY,
                });
              }}
              onMouseUp={() => {
                if (drawRect) {
                  const left = Math.min(drawRect.startX, drawRect.curX);
                  const top = Math.min(drawRect.startY, drawRect.curY);
                  const right = Math.max(drawRect.startX, drawRect.curX);
                  const bottom = Math.max(drawRect.startY, drawRect.curY);

                  if (right - left >= 20 && bottom - top >= 20) {
                    const topLeft = screenToFlowPosition({ x: left, y: top });
                    const bottomRight = screenToFlowPosition({
                      x: right,
                      y: bottom,
                    });
                    dispatch({
                      type: "group/createFromRect",
                      rect: {
                        x: topLeft.x,
                        y: topLeft.y,
                        width: bottomRight.x - topLeft.x,
                        height: bottomRight.y - topLeft.y,
                      },
                    });
                  }
                }
                setDrawRect(null);
                setDrawGroupMode(false);
              }}
            >
              <div className="fixed top-16 left-1/2 -translate-x-1/2 bg-blue-600 text-white text-xs font-semibold px-3.5 py-1.5 rounded-full shadow-lg flex flex-row items-center gap-2 pointer-events-auto">
                <span>Drag a box around components to group them</span>
                <button
                  type="button"
                  onMouseDown={(e) => e.stopPropagation()}
                  onClick={(e) => {
                    e.stopPropagation();
                    setDrawRect(null);
                    setDrawGroupMode(false);
                  }}
                  className="bg-white/20 hover:bg-white/30 px-2 py-0.5 rounded-full text-[11px] cursor-pointer"
                >
                  Cancel (Esc)
                </button>
              </div>

              {drawRect && (
                <div
                  style={{
                    left: Math.min(drawRect.startX, drawRect.curX),
                    top: Math.min(drawRect.startY, drawRect.curY),
                    width: Math.abs(drawRect.curX - drawRect.startX),
                    height: Math.abs(drawRect.curY - drawRect.startY),
                  }}
                  className="fixed border-2 border-dashed border-blue-500 bg-blue-500/10 rounded-xl pointer-events-none"
                />
              )}
            </div>
          )}

          {showApiDocs && (
            <ApiDocsModal onClose={() => setShowApiDocs(false)} />
          )}

          {showLogs && (
            <LogViewer
              logs={logs}
              onClose={() => setShowLogs(false)}
              onClearLogs={() => setLogs([])}
            />
          )}
        </ReactFlow>
      </div>
    </DesignContextProvider>
  );
}
