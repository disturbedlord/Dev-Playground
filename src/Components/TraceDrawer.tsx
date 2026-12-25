/**
 * @file TraceDrawer.tsx
 * @description Compact bottom-left drawer listing recent and in-flight
 * `TraceRecord`s so users can easily click any request to inspect its payload
 * and highlight its traversed path on the canvas.
 */

import { Panel } from "@xyflow/react";
import { useState } from "react";
import { IoChevronDown, IoChevronForward, IoCloseOutline } from "react-icons/io5";
import type { TraceRecord } from "../Types/protocol";

type TraceDrawerProps = {
  traces: TraceRecord[];
  /** Node IDs of client-facing origins (Display UI and Client templates). */
  clientOriginIds: Set<string>;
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
 * Floating bottom-left Request Trace list with separate collapsible sections
 * for Client Requests (Display / Client origins) and Internal Requests.
 */
export function TraceDrawer({
  traces,
  clientOriginIds,
  selectedTraceId,
  onSelect,
  onClear,
  onClose,
}: TraceDrawerProps) {
  const [showClient, setShowClient] = useState(true);
  const [showInternal, setShowInternal] = useState(false);

  const clientTraces = traces.filter((t) => clientOriginIds.has(t.origin));
  const internalTraces = traces.filter((t) => !clientOriginIds.has(t.origin));

  const renderRow = (t: TraceRecord) => (
    <button
      key={t.traceId}
      type="button"
      onClick={() => onSelect(t.traceId)}
      className={`w-full text-left px-3 py-2 flex flex-row items-center justify-between gap-2 cursor-pointer transition-colors ${
        selectedTraceId === t.traceId ? "bg-amber-50" : "hover:bg-slate-50"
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
  );

  return (
    <Panel
      position="bottom-left"
      className="bg-white rounded-lg shadow-2xl border border-slate-200 w-72 max-h-80 flex flex-col overflow-hidden"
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

      <div className="nowheel overflow-y-auto flex-1">
        {traces.length === 0 ? (
          <div className="p-4 text-center text-[11px] text-slate-400">
            No requests yet. Run the simulation to see live traces.
          </div>
        ) : (
          <div className="flex flex-col">
            {/* Client Requests section (expanded by default) */}
            <button
              type="button"
              onClick={() => setShowClient((v) => !v)}
              className="w-full px-3 py-1.5 bg-blue-50/70 hover:bg-blue-50 border-b border-slate-200 flex flex-row items-center justify-between text-[10px] font-bold uppercase tracking-wide text-blue-700 cursor-pointer"
            >
              <span>Client Requests ({clientTraces.length})</span>
              {showClient ? (
                <IoChevronDown size={13} />
              ) : (
                <IoChevronForward size={13} />
              )}
            </button>
            {showClient && (
              <div className="divide-y divide-slate-100">
                {clientTraces.length > 0 ? (
                  clientTraces.map(renderRow)
                ) : (
                  <div className="px-3 py-2 text-[11px] text-slate-400 italic">
                    No client requests yet
                  </div>
                )}
              </div>
            )}

            {/* Internal Requests section (collapsed by default) */}
            <button
              type="button"
              onClick={() => setShowInternal((v) => !v)}
              className="w-full px-3 py-1.5 bg-slate-100/80 hover:bg-slate-100 border-y border-slate-200 flex flex-row items-center justify-between text-[10px] font-bold uppercase tracking-wide text-slate-600 cursor-pointer"
            >
              <span>Internal Requests ({internalTraces.length})</span>
              {showInternal ? (
                <IoChevronDown size={13} />
              ) : (
                <IoChevronForward size={13} />
              )}
            </button>
            {showInternal && (
              <div className="divide-y divide-slate-100">
                {internalTraces.length > 0 ? (
                  internalTraces.map(renderRow)
                ) : (
                  <div className="px-3 py-2 text-[11px] text-slate-400 italic">
                    No internal requests yet
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </Panel>
  );
}
