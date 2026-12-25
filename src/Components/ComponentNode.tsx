/**
 * @file ComponentNode.tsx
 * @description Custom React Flow node representing one system component.
 *
 * Renders the template's icon and accent color, editable label, component ID
 * pill, selection toolbar (resize, rename, inspect, delete), and during
 * Simulate mode subscribes to `node:<id>` on the Engine's EventBus to show
 * live queue depth (`Q:<n>`), handled count (`✓<n>`), and Running/Stopped state.
 */

import { Handle, NodeResizer, Position } from "@xyflow/react";
import { memo, useEffect, useState } from "react";
import { FaRegCircleStop, FaSkull, FaHeartPulse } from "react-icons/fa6";
import {
  MdContentCopy,
  MdDeleteOutline,
  MdDragIndicator,
} from "react-icons/md";
import { RiCodeBlock } from "react-icons/ri";
import { useDesignContext } from "../Contexts/DesignContext";
import { getTemplate } from "../Library";
import { renderSystemIcon } from "../Library/icons";
import { Engine } from "../Simulation/engineInstance";
import type { ComponentData } from "../Types/design";
import type { NodeStatsEvent, NodeViewData } from "../Types/protocol";
import { DisplayFrame } from "./DisplayFrame";
import { Spinner } from "./utils/CommonUIs";
import { ImFileText } from "react-icons/im";

type ComponentNodeProps = {
  data: ComponentData;
  selected: boolean;
  dragging?: boolean;
};

const INITIAL_STATS: NodeStatsEvent = {
  queue: 0,
  handled: 0,
  running: false,
};

/**
 * Custom React Flow node component for a single simulated service/resource.
 */
const ComponentNode = ({ data, selected, dragging }: ComponentNodeProps) => {
  const {
    dispatch,
    mode,
    openInspector,
    simRunKey,
    selectedNodeCount,
  } = useDesignContext();
  const [isEditingLabel, setIsEditingLabel] = useState(false);
  const [draftLabel, setDraftLabel] = useState(data.label);
  const [isActivelyResizing, setIsActivelyResizing] = useState(false);
  const [showDataView, setShowDataView] = useState(false);
  const [dataOffset, setDataOffset] = useState({ x: 0, y: 0 });
  const [stats, setStats] = useState<NodeStatsEvent>(INITIAL_STATS);
  const [viewData, setViewData] = useState<NodeViewData | null>(null);

  const commitRename = () => {
    setIsEditingLabel(false);
    const trimmed = draftLabel.trim();
    if (trimmed && trimmed !== data.label) {
      dispatch({
        type: "node/update",
        id: data.id,
        patch: { label: trimmed },
      });
    } else {
      setDraftLabel(data.label);
    }
  };

  const handleDataDragStart = (e: React.MouseEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement;
    if (target.closest("button")) return;
    e.stopPropagation();
    const startMouseX = e.clientX;
    const startMouseY = e.clientY;
    const startX = dataOffset.x;
    const startY = dataOffset.y;

    const onMove = (ev: MouseEvent) => {
      setDataOffset({
        x: startX + (ev.clientX - startMouseX),
        y: startY + (ev.clientY - startMouseY),
      });
    };
    const onUp = () => {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
    };
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
  };

  const template = getTemplate(data.templateId);
  const accentColor = data.color ?? template.color;
  const isSimulating = mode === "Simulate";
  const isDisplay = data.templateId === "display";

  // Subscribe to live worker stats and live Data View updates for this node ID.
  useEffect(() => {
    const unsubStats = Engine.bus.on<NodeStatsEvent>(
      `node:${data.id}`,
      (nextStats) => {
        setStats(nextStats);
      },
    );
    const unsubView = Engine.bus.on<NodeViewData | null>(
      `node-view:${data.id}`,
      (nextView) => {
        setViewData(nextView);
      },
    );
    return () => {
      unsubStats();
      unsubView();
    };
  }, [data.id]);

  return (
    <>
      {/* Component technical name pill displayed cleanly on top-left of the node */}
      <span className="absolute left-0 -top-6 inline-flex items-center rounded-full bg-purple-50 px-2 py-0.5 text-[10px] font-mono font-semibold text-purple-700 ring-1 ring-inset ring-purple-700/15 whitespace-nowrap">
        {data.id}
      </span>

      {/* Selection toolbar (hidden during multi-select so drag selection stays uncluttered) */}
      {selected && selectedNodeCount <= 1 && (
        <div className="absolute right-0 -top-7 flex flex-row justify-end gap-2 items-center bg-white/90 px-2 py-0.5 rounded shadow-sm border border-slate-200">
          <button
            type="button"
            title="Inspect config & code"
            onClick={() => openInspector(data.id)}
            className="cursor-pointer text-slate-700 hover:text-blue-600"
          >
            <RiCodeBlock />
          </button>
          {!isDisplay && (
            <button
              type="button"
              title="Toggle live data view"
              onClick={() => setShowDataView((prev) => !prev)}
              className={`cursor-pointer ${
                showDataView
                  ? "text-blue-600"
                  : "text-slate-700 hover:text-blue-600"
              }`}
            >
              <ImFileText size={12} />
            </button>
          )}
          {!isSimulating && (
            <button
              type="button"
              title="Clone component"
              onClick={() => dispatch({ type: "node/clone", id: data.id })}
              className="cursor-pointer text-slate-700 hover:text-blue-600"
            >
              <MdContentCopy size={13} />
            </button>
          )}
          {!isSimulating && (
            <button
              type="button"
              title="Delete component"
              onClick={() => dispatch({ type: "node/delete", id: data.id })}
              className="cursor-pointer text-slate-700 hover:text-red-500"
            >
              <MdDeleteOutline />
            </button>
          )}
        </div>
      )}

      {/* Live simulation badge: Kill/Revive chaos toggle, queue depth, handled count, DEAD or Running/Stopped (worker nodes only) */}
      {isSimulating && !isDisplay && (
        <div className="absolute right-0 -bottom-6 flex flex-row items-center gap-1 whitespace-nowrap">
          <button
            type="button"
            title={stats.dead ? "Revive node" : "Kill node (chaos)"}
            onClick={(e) => {
              e.stopPropagation();
              if (stats.dead) {
                Engine.reviveNode(data.id);
              } else {
                Engine.killNode(data.id);
              }
            }}
            className={`text-[10px] font-semibold px-1.5 py-0.5 rounded flex flex-row items-center gap-1 cursor-pointer ${
              stats.dead
                ? "bg-emerald-600 text-white hover:bg-emerald-700"
                : "bg-red-600 text-white hover:bg-red-700"
            }`}
          >
            {stats.dead ? (
              <>
                <FaHeartPulse size={9} /> Revive
              </>
            ) : (
              <>
                <FaSkull size={9} /> Kill
              </>
            )}
          </button>

          {stats.dead ? (
            <div className="bg-red-700 text-white text-[10px] font-bold px-1.5 py-0.5 rounded">
              DEAD
            </div>
          ) : (
            <>
              <span className="bg-slate-800 text-white text-[10px] font-mono px-1.5 py-0.5 rounded">
                Q:{stats.queue} ✓{stats.handled}
              </span>
              {stats.running ? (
                <div className="bg-[#ecfdf5] flex flex-row gap-1 text-[#004f3b] text-[10px] font-semibold px-1.5 py-0.5 rounded justify-center items-center">
                  <Spinner size={8} /> Running
                </div>
              ) : (
                <div className="bg-[#fff1f2] flex flex-row gap-1 text-[#8b0836] text-[10px] font-semibold px-1.5 py-0.5 rounded justify-center items-center">
                  <FaRegCircleStop size={10} /> Stopped
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* Resize handles placed OUTSIDE the overflow-hidden card — always visible when selected */}
      {(isDisplay || !isSimulating) && (
        <NodeResizer
          color={accentColor}
          minWidth={isDisplay ? 220 : 120}
          minHeight={isDisplay ? 160 : 64}
          isVisible={selected && selectedNodeCount <= 1}
          onResizeStart={() => setIsActivelyResizing(true)}
          onResizeEnd={() => setIsActivelyResizing(false)}
          handleStyle={{ width: 12, height: 12, borderRadius: 3 }}
          lineStyle={{ borderWidth: 2 }}
        />
      )}

      {/* Main node card (double-clicking the card does NOT open code editor) */}
      <div
        className={`rounded-lg flex flex-col shadow bg-white border-t-4 h-full ${
          isDisplay
            ? "overflow-hidden"
            : "justify-center items-center px-2 py-1"
        }`}
        style={{ borderTopColor: accentColor }}
      >

        <div
          className={`flex flex-row items-center gap-1.5 w-full ${
            isDisplay
              ? "justify-between px-2.5 py-1.5 border-b border-slate-200 bg-slate-50 shrink-0"
              : "justify-center"
          }`}
        >
          <div className="flex flex-row items-center gap-1.5 min-w-0">
            {renderSystemIcon(data.iconKey, template.icon, {
              size: 18,
              style: { color: accentColor },
              className: "shrink-0",
            })}
            <div
              className="componentFont truncate"
              onDoubleClick={(e) => {
                if (isSimulating) return;
                e.stopPropagation();
                setDraftLabel(data.label);
                setIsEditingLabel(true);
              }}
            >
              {isEditingLabel && !isSimulating ? (
                <input
                  className="nodrag nopan w-full border-b border-slate-400 outline-none text-xs text-center"
                  value={draftLabel}
                  autoFocus
                  onBlur={commitRename}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") commitRename();
                    if (e.key === "Escape") {
                      setDraftLabel(data.label);
                      setIsEditingLabel(false);
                    }
                  }}
                  onChange={(e) => setDraftLabel(e.target.value)}
                />
              ) : (
                <div
                  title="Double-click to rename"
                  className="text-xs font-semibold text-slate-800 truncate cursor-text"
                >
                  {data.label}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Sandboxed HTML+CSS+JS iframe for Display nodes.
            Disable pointer-events while actively dragging or resizing so the iframe
            cannot steal mousemove/mouseup events. */}
        {isDisplay && (
          <div
            className={`nodrag nopan nowheel flex-1 min-h-0 w-full ${
              isActivelyResizing || dragging ? "pointer-events-none" : ""
            }`}
          >
            <DisplayFrame
              nodeId={data.id}
              label={data.label}
              htmlCode={data.code}
              simRunKey={simRunKey}
            />
          </div>
        )}

        {/* 4-sided bidirectional handles (ConnectionMode.Loose allows any handle to be source or target) */}
        <Handle
          id="left"
          position={Position.Left}
          type="source"
          style={{ background: "none", border: "none", width: 12, height: 12 }}
        >
          <div className="w-[12px] h-[12px] border border-gray-400 hover:border-blue-500 hover:bg-blue-50 rounded-full bg-white transition-colors" />
        </Handle>
        <Handle
          id="right"
          position={Position.Right}
          type="source"
          style={{ background: "none", border: "none", width: 12, height: 12 }}
        >
          <div className="w-[12px] h-[12px] border border-gray-400 hover:border-blue-500 hover:bg-blue-50 rounded-full bg-white transition-colors" />
        </Handle>
        <Handle
          id="top"
          position={Position.Top}
          type="source"
          style={{ background: "none", border: "none", width: 12, height: 12 }}
        >
          <div className="w-[12px] h-[12px] border border-gray-400 hover:border-blue-500 hover:bg-blue-50 rounded-full bg-white transition-colors" />
        </Handle>
        <Handle
          id="bottom"
          position={Position.Bottom}
          type="source"
          style={{ background: "none", border: "none", width: 12, height: 12 }}
        >
          <div className="w-[12px] h-[12px] border border-gray-400 hover:border-blue-500 hover:bg-blue-50 rounded-full bg-white transition-colors" />
        </Handle>
      </div>

      {/* Toggleable, draggable & resizable live data drawer beneath the node */}
      {showDataView && !isDisplay && (
        <div
          style={{
            transform: `translate(${dataOffset.x}px, ${dataOffset.y}px)`,
            resize: "both",
            minWidth: 220,
            minHeight: 80,
          }}
          className={`nodrag nopan nowheel absolute left-0 ${
            isSimulating ? "top-[calc(100%+28px)]" : "top-[calc(100%+6px)]"
          } w-64 max-h-64 overflow-y-auto bg-white rounded-md shadow-lg border border-slate-200 p-2 text-[11px] z-30`}
        >
          <div
            onMouseDown={handleDataDragStart}
            className="flex flex-row items-center justify-between border-b border-slate-100 pb-1 mb-1 cursor-grab active:cursor-grabbing select-none"
          >
            <span className="font-bold text-[10px] uppercase tracking-wider text-slate-500 flex flex-row items-center gap-1">
              <MdDragIndicator size={13} className="text-slate-400" />
              Live Data
            </span>
            <button
              type="button"
              onClick={() => setShowDataView(false)}
              className="text-[10px] text-slate-400 hover:text-slate-700 cursor-pointer"
            >
              Hide
            </button>
          </div>

          {!viewData ? (
            <div className="text-slate-400 italic text-[10px] py-1">
              No data yet. Call <code className="font-mono">SetView(data)</code>{" "}
              in code.
            </div>
          ) : viewData.kind === "text" ? (
            <pre className="font-mono text-[10px] text-slate-800 whitespace-pre-wrap break-words">
              {viewData.text}
            </pre>
          ) : viewData.kind === "list" ? (
            viewData.items.length === 0 ? (
              <div className="text-slate-400 italic text-[10px]">
                Empty list
              </div>
            ) : (
              <ul className="flex flex-col gap-1 font-mono text-[10px] text-slate-800">
                {viewData.items.map((item, idx) => (
                  <li
                    key={idx}
                    className="bg-slate-50 px-1.5 py-0.5 rounded border border-slate-100 break-all"
                  >
                    <span className="text-slate-400 mr-1">#{idx + 1}</span>
                    {item}
                  </li>
                ))}
              </ul>
            )
          ) : viewData.rows.length === 0 ? (
            <div className="text-slate-400 italic text-[10px]">Empty store</div>
          ) : (
            <table className="w-full text-left border-collapse font-mono text-[10px]">
              <thead>
                <tr className="text-slate-500 border-b border-slate-200">
                  <th className="py-0.5 pr-2 font-semibold">Key</th>
                  <th className="py-0.5 font-semibold">Value</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {viewData.rows.map((row) => (
                  <tr key={row.key}>
                    <td className="py-0.5 pr-2 text-blue-700 font-semibold align-top break-all">
                      {row.key}
                    </td>
                    <td className="py-0.5 text-slate-800 align-top break-all">
                      {row.value}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}
    </>
  );
};

export default memo(ComponentNode);
