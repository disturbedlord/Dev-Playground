/**
 * @file InspectorPanel.tsx
 * @description Right-docked inspector panel shown when a node is selected,
 * with a draggable left-edge resize handle so you can widen or narrow the editor.
 *
 * Provides:
 * - Editable component label, component technical ID badge, and Close button.
 * - "Config" tab (schema-driven parameter form) and "Code" / "HTML" tab (Monaco editor).
 * - "Save template" action to persist the node into localStorage "My Templates".
 */

import { Panel, type Node } from "@xyflow/react";
import { useState } from "react";
import { FaRegBookmark } from "react-icons/fa";
import { IoCloseOutline } from "react-icons/io5";
import { useDesignContext } from "../Contexts/DesignContext";
import { getTemplate } from "../Library";
import type { ComponentData } from "../Types/design";
import CodeEditor from "./CodeEditor";
import { ConfigForm } from "./ConfigForm";

type InspectorPanelProps = {
  node: Node<ComponentData>;
  onClose: () => void;
  onSaveAsTemplate: (node: Node<ComponentData>) => void;
};

const INSPECTOR_WIDTH_KEY = "inspectorWidth.v1";

function loadInspectorWidth(): number {
  try {
    const raw = localStorage.getItem(INSPECTOR_WIDTH_KEY);
    if (raw) {
      const parsed = Number(raw);
      if (!Number.isNaN(parsed) && parsed >= 360) return parsed;
    }
  } catch {
    // Ignore storage errors
  }
  return 540;
}

/**
 * Right-docked, horizontally resizable inspector panel for editing a selected
 * node's label, config parameters, and JavaScript / HTML code.
 */
export function InspectorPanel({
  node,
  onClose,
  onSaveAsTemplate,
}: InspectorPanelProps) {
  const { dispatch, mode } = useDesignContext();
  const [activeTab, setActiveTab] = useState<"config" | "code">(
    node.data.configSchema.length > 0 ? "config" : "code",
  );
  const [width, setWidth] = useState<number>(loadInspectorWidth);

  const isSimulating = mode === "Simulate";
  const template = getTemplate(node.data.templateId);
  const Icon = template.icon;

  // Drag the left border to resize the docked panel width smoothly and remember it.
  const handleResizeMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    e.preventDefault();
    const startX = e.clientX;
    const startWidth = width;
    let latestWidth = startWidth;

    const onMouseMove = (ev: MouseEvent) => {
      const nextWidth = startWidth + (startX - ev.clientX);
      const maxWidth = Math.floor(window.innerWidth * 0.85);
      latestWidth = Math.min(maxWidth, Math.max(360, nextWidth));
      setWidth(latestWidth);
    };

    const onMouseUp = () => {
      try {
        localStorage.setItem(INSPECTOR_WIDTH_KEY, String(latestWidth));
      } catch {
        // Ignore storage errors
      }
      window.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("mouseup", onMouseUp);
    };

    window.addEventListener("mousemove", onMouseMove);
    window.addEventListener("mouseup", onMouseUp);
  };

  return (
    <Panel
      id="inspectorPanel"
      position="top-right"
      style={{ width }}
      className="bg-white h-full m-0! rounded-l shadow-xl border-l border-slate-200 flex flex-col relative"
    >
      {/* Left-edge drag handle to widen/narrow the docked editor */}
      <div
        onMouseDown={handleResizeMouseDown}
        title="Drag to resize editor width"
        className="absolute left-0 top-0 bottom-0 w-1.5 cursor-col-resize hover:bg-blue-500/40 transition-colors z-50"
      />

      {/* Header: template icon, editable label, technical ID, Save template, Close */}
      <div className="px-3 py-2.5 border-b border-slate-200 bg-slate-50 flex flex-row items-center justify-between gap-2">
        <div className="flex flex-row items-center gap-2 min-w-0 flex-1">
          <Icon size={20} style={{ color: template.color }} className="shrink-0" />
          <input
            type="text"
            disabled={isSimulating}
            value={node.data.label}
            onChange={(e) =>
              dispatch({
                type: "node/update",
                id: node.id,
                patch: { label: e.target.value },
              })
            }
            className="font-bold text-sm text-slate-800 bg-transparent border-b border-transparent focus:border-blue-500 outline-none truncate w-full disabled:cursor-not-allowed"
          />
          <span className="text-[10px] font-mono bg-purple-50 text-purple-700 px-1.5 py-0.5 rounded shrink-0">
            {node.id}
          </span>
        </div>

        <div className="flex flex-row items-center gap-1.5 shrink-0">
          <button
            type="button"
            title="Save as template"
            onClick={() => onSaveAsTemplate(node)}
            className="flex flex-row items-center gap-1 text-xs font-medium text-slate-700 hover:text-blue-600 bg-slate-200/70 hover:bg-slate-200 px-2 py-1 rounded cursor-pointer whitespace-nowrap"
          >
            <FaRegBookmark size={12} />
            <span>Save template</span>
          </button>
          <button
            type="button"
            title="Close inspector"
            onClick={onClose}
            className="cursor-pointer text-slate-500 hover:text-slate-800"
          >
            <IoCloseOutline size={22} />
          </button>
        </div>
      </div>

      {/* Tabs: Config / Code */}
      <div className="flex flex-row border-b border-slate-200 px-3 bg-slate-50 shrink-0">
        <button
          type="button"
          onClick={() => setActiveTab("config")}
          className={`px-3 py-2 text-xs font-semibold border-b-2 cursor-pointer transition-colors ${
            activeTab === "config"
              ? "border-blue-600 text-blue-600"
              : "border-transparent text-slate-500 hover:text-slate-800"
          }`}
        >
          Config ({node.data.configSchema.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("code")}
          className={`px-3 py-2 text-xs font-semibold border-b-2 cursor-pointer transition-colors ${
            activeTab === "code"
              ? "border-blue-600 text-blue-600"
              : "border-transparent text-slate-500 hover:text-slate-800"
          }`}
        >
          {node.data.templateId === "display" ? "HTML" : "Code"}
        </button>
        {isSimulating && (
          <span className="ml-auto self-center text-[10px] font-semibold text-amber-700 bg-amber-100 px-2 py-0.5 rounded">
            Read-only while running
          </span>
        )}
      </div>

      {/* Tab content */}
      {activeTab === "config" ? (
        <ConfigForm
          schema={node.data.configSchema}
          values={node.data.config}
          disabled={isSimulating}
          onChange={(nextConfig) =>
            dispatch({
              type: "node/update",
              id: node.id,
              patch: { config: nextConfig },
            })
          }
        />
      ) : (
        <CodeEditor
          code={node.data.code}
          readOnly={isSimulating}
          language={node.data.templateId === "display" ? "html" : "javascript"}
          onChange={(nextCode) =>
            dispatch({
              type: "node/update",
              id: node.id,
              patch: { code: nextCode },
            })
          }
        />
      )}
    </Panel>
  );
}
