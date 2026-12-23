/**
 * @file EdgeInspectorPopover.tsx
 * @description Compact floating popover shown when an edge is clicked.
 *
 * Allows editing:
 * - Edge routing label (e.g. "/users", "/orders", "shard-0") in Design mode.
 * - Extra network latency (ms) and packet drop probability (0-100%), which
 *   apply live to SimulationEngine during Simulate mode and also persist in DesignDoc.
 */

import { Panel, type Edge } from "@xyflow/react";
import { IoCloseOutline } from "react-icons/io5";
import { Engine } from "../Simulation/engineInstance";
import type { CanvasMode, EdgeData } from "../Types/design";

type EdgeInspectorPopoverProps = {
  edge: Edge<EdgeData>;
  mode: CanvasMode;
  onUpdate: (patch: Partial<EdgeData>) => void;
  onClose: () => void;
};

/**
 * Floating popover for inspecting and injecting chaos on a selected edge.
 */
export function EdgeInspectorPopover({
  edge,
  mode,
  onUpdate,
  onClose,
}: EdgeInspectorPopoverProps) {
  const isSimulating = mode === "Simulate";
  const label = edge.data?.label ?? "";
  const extraLatencyMs = edge.data?.extraLatencyMs ?? 0;
  const dropRate = edge.data?.dropRate ?? 0;

  const handleLatencyChange = (value: number) => {
    const clean = Math.max(0, Number.isNaN(value) ? 0 : value);
    onUpdate({ extraLatencyMs: clean });
    if (isSimulating) {
      Engine.setEdgeChaos(edge.source, edge.target, { extraLatencyMs: clean });
    }
  };

  const handleDropRateChange = (value: number) => {
    const clean = Math.min(100, Math.max(0, Number.isNaN(value) ? 0 : value));
    onUpdate({ dropRate: clean });
    if (isSimulating) {
      Engine.setEdgeChaos(edge.source, edge.target, { dropRate: clean });
    }
  };

  return (
    <Panel
      position="bottom-right"
      className="bg-white rounded-lg shadow-xl border border-slate-200 w-72 p-3"
    >
      <div className="flex flex-row items-center justify-between border-b border-slate-200 pb-2 mb-3">
        <div className="text-xs font-bold text-slate-800">
          Edge {edge.source} → {edge.target}
        </div>
        <button
          type="button"
          title="Close edge inspector"
          onClick={onClose}
          className="cursor-pointer text-slate-500 hover:text-slate-800"
        >
          <IoCloseOutline size={18} />
        </button>
      </div>

      <div className="flex flex-col gap-3">
        {/* Optional routing label (Design mode only) */}
        <div className="flex flex-col gap-1">
          <label className="text-xs font-semibold text-slate-700">
            Edge label
            <span className="ml-1 font-mono text-[10px] font-normal text-slate-400">
              TargetInfo().edgeLabel
            </span>
          </label>
          <input
            type="text"
            disabled={isSimulating}
            placeholder="e.g. /users, /orders, shard-0"
            value={label}
            onChange={(e) => onUpdate({ label: e.target.value })}
            className="border border-slate-300 rounded px-2 py-1 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:bg-slate-100 disabled:cursor-not-allowed"
          />
        </div>

        {/* Extra latency (live in Simulate mode) */}
        <div className="flex flex-col gap-1">
          <div className="flex flex-row justify-between text-xs">
            <label className="font-semibold text-slate-700">
              Extra latency (ms)
            </label>
            <span className="font-mono text-slate-500">+{extraLatencyMs}ms</span>
          </div>
          <input
            type="range"
            min={0}
            max={3000}
            step={100}
            value={extraLatencyMs}
            onChange={(e) => handleLatencyChange(Number(e.target.value))}
            className="w-full accent-blue-600 cursor-pointer"
          />
        </div>

        {/* Packet drop % (live in Simulate mode) */}
        <div className="flex flex-col gap-1">
          <div className="flex flex-row justify-between text-xs">
            <label className="font-semibold text-slate-700">
              Packet drop (%)
            </label>
            <span className="font-mono text-slate-500">{dropRate}%</span>
          </div>
          <input
            type="range"
            min={0}
            max={100}
            step={5}
            value={dropRate}
            onChange={(e) => handleDropRateChange(Number(e.target.value))}
            className="w-full accent-red-600 cursor-pointer"
          />
        </div>
      </div>
    </Panel>
  );
}
