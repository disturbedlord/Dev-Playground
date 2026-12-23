/**
 * @file TraceDrawer.tsx
 * @description Compact bottom-left drawer listing recent and in-flight
 * `TraceRecord`s so users can easily click any request to inspect its payload
 * and highlight its traversed path on the canvas.
 */

import { Panel } from "@xyflow/react";
import { IoCloseOutline } from "react-icons/io5";
import type { TraceRecord } from "../Types/protocol";

type TraceDrawerProps = {
  traces: TraceRecord[];
  selectedTraceId?: string;
  onSelect: (traceId: string) => void;
  onClear: () => void;
  onClose: () => void;
};

const DOT_COLOR: Record<TraceRecord["status"], string> = {
  "in-flight": "bg-blue-500",
  completed: "bg-emerald-500",
  dropped: "bg-amber-500",
  failed: "bg-red-500",
};

/**
 * Floating bottom-left Request Trace list.
 */
export function TraceDrawer({
  traces,
  selectedTraceId,
  onSelect,
  onClear,
  onClose,
}: TraceDrawerProps) {
  return (
    <Panel
      position="bottom-left"
      className="bg-white rounded-lg shadow-2xl border border-slate-200 w-72 max-h-72 flex flex-col overflow-hidden"
    >
      <div className="px-3 py-2 border-b border-slate-200 bg-slate-50 flex flex-row items-center justify-between">
        <span className="font-bold text-xs text-slate-800">
          Request Traces ({traces.length})
        </span>
        <div className="flex flex-row items-center gap-2">
          <button
            type="button"
            onClick={onClear}
            className="text-[11px] text-slate-500 hover:text-slate-800 cursor-pointer"
          >
            Clear
          </button>
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer text-slate-500 hover:text-slate-800"
          >
            <IoCloseOutline size={18} />
          </button>
        </div>
      </div>

      <div className="overflow-y-auto flex-1 divide-y divide-slate-100">
        {traces.length === 0 ? (
          <div className="p-4 text-center text-[11px] text-slate-400">
            No requests yet. Run the simulation to see live traces.
          </div>
        ) : (
          traces.map((t) => (
            <button
              key={t.traceId}
              type="button"
              onClick={() => onSelect(t.traceId)}
              className={`w-full text-left px-3 py-2 flex flex-row items-center justify-between gap-2 cursor-pointer transition-colors ${
                selectedTraceId === t.traceId
                  ? "bg-amber-50"
                  : "hover:bg-slate-50"
              }`}
            >
              <div className="flex flex-row items-center gap-2 min-w-0">
                <span
                  className={`w-2 h-2 rounded-full shrink-0 ${DOT_COLOR[t.status]}`}
                />
                <span className="font-mono text-xs font-semibold text-slate-800 truncate">
                  {t.label}
                </span>
              </div>
              <span className="text-[10px] font-mono text-slate-400 shrink-0">
                {t.hops.length} hops
              </span>
            </button>
          ))
        )}
      </div>
    </Panel>
  );
}
