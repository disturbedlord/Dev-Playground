/**
 * @file EdgeInspectorPopover.tsx
 * @description Compact floating popover shown when an edge is clicked.
 *
 * Allows configuring:
 * - Real-world Network Presets (LAN, Wi-Fi, 5G, 4G, 3G, Satellite).
 * - Optional routing label (e.g. "/users", "/orders", "shard-0") in Design mode.
 * - Live extra latency (ms), jitter (±ms), and packet drop (%) sliders.
 */

import { Panel, type Edge } from "@xyflow/react";
import { IoCloseOutline } from "react-icons/io5";
import { MdDeleteOutline } from "react-icons/md";
import {
  NETWORK_PROFILES,
  type NetworkProfile,
} from "../Library/networkProfiles";
import { Engine } from "../Simulation/engineInstance";
import type { CanvasMode, EdgeData } from "../Types/design";

type EdgeInspectorPopoverProps = {
  edge: Edge<EdgeData>;
  mode: CanvasMode;
  onUpdate: (patch: Partial<EdgeData>) => void;
  onDelete: () => void;
  onClose: () => void;
};

/**
 * Floating popover for inspecting an edge and applying network profiles or chaos.
 */
export function EdgeInspectorPopover({
  edge,
  mode,
  onUpdate,
  onDelete,
  onClose,
}: EdgeInspectorPopoverProps) {
  const isSimulating = mode === "Simulate";
  const label = edge.data?.label ?? "";
  const networkProfile = edge.data?.networkProfile ?? "lan";
  const extraLatencyMs = edge.data?.extraLatencyMs ?? 0;
  const jitterMs = edge.data?.jitterMs ?? 0;
  const dropRate = edge.data?.dropRate ?? 0;

  const applyProfile = (profile: NetworkProfile) => {
    onUpdate({
      networkProfile: profile.id,
      extraLatencyMs: profile.extraLatencyMs,
      jitterMs: profile.jitterMs,
      dropRate: profile.dropRate,
    });
    if (isSimulating) {
      Engine.setEdgeChaos(edge.source, edge.target, {
        extraLatencyMs: profile.extraLatencyMs,
        jitterMs: profile.jitterMs,
        dropRate: profile.dropRate,
      });
    }
  };

  const handleLatencyChange = (value: number) => {
    const clean = Math.max(0, Number.isNaN(value) ? 0 : value);
    onUpdate({ extraLatencyMs: clean });
    if (isSimulating) {
      Engine.setEdgeChaos(edge.source, edge.target, { extraLatencyMs: clean });
    }
  };

  const handleJitterChange = (value: number) => {
    const clean = Math.max(0, Number.isNaN(value) ? 0 : value);
    onUpdate({ jitterMs: clean });
    if (isSimulating) {
      Engine.setEdgeChaos(edge.source, edge.target, { jitterMs: clean });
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
      className="bg-white rounded-lg shadow-xl border border-slate-200 w-80 p-3"
    >
      <div className="flex flex-row items-center justify-between border-b border-slate-200 pb-2 mb-3">
        <div className="text-xs font-bold text-slate-800 truncate">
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
        {/* Real-world Network Profile presets */}
        <div className="flex flex-col gap-1.5">
          <label className="text-xs font-semibold text-slate-700">
            Network Profile
          </label>
          <div className="grid grid-cols-3 gap-1.5">
            {NETWORK_PROFILES.map((p) => {
              const active = networkProfile === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => applyProfile(p)}
                  className={`px-2 py-1 rounded text-[11px] font-semibold cursor-pointer border transition-colors ${
                    active
                      ? "bg-blue-50 border-blue-500 text-blue-700"
                      : "bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100"
                  }`}
                >
                  {p.label}
                </button>
              );
            })}
          </div>
        </div>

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
            step={25}
            value={extraLatencyMs}
            onChange={(e) => handleLatencyChange(Number(e.target.value))}
            className="w-full accent-blue-600 cursor-pointer"
          />
        </div>

        {/* Jitter ±ms (live in Simulate mode) */}
        <div className="flex flex-col gap-1">
          <div className="flex flex-row justify-between text-xs">
            <label className="font-semibold text-slate-700">Jitter (±ms)</label>
            <span className="font-mono text-slate-500">±{jitterMs}ms</span>
          </div>
          <input
            type="range"
            min={0}
            max={500}
            step={10}
            value={jitterMs}
            onChange={(e) => handleJitterChange(Number(e.target.value))}
            className="w-full accent-purple-600 cursor-pointer"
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
            step={1}
            value={dropRate}
            onChange={(e) => handleDropRateChange(Number(e.target.value))}
            className="w-full accent-red-600 cursor-pointer"
          />
        </div>

        {/* Delete edge button (Design mode only) */}
        {!isSimulating && (
          <button
            type="button"
            onClick={onDelete}
            className="mt-1 w-full py-1.5 px-2.5 rounded-md border border-red-200 bg-red-50 text-red-600 hover:bg-red-100 text-xs font-semibold flex flex-row items-center justify-center gap-1.5 cursor-pointer transition-colors"
          >
            <MdDeleteOutline size={15} />
            <span>Delete Edge</span>
          </button>
        )}
      </div>
    </Panel>
  );
}
