/**
 * @file PacketInspector.tsx
 * @description Floating inspector card displayed when the user clicks a
 * traveling packet pill on an edge or selects a request in TraceDrawer.
 *
 * Displays the request's status, origin, hop-by-hop timeline, latest JSON
 * payload, and a "Drop Packet" action while the request is in-flight.
 */

import { Panel } from "@xyflow/react";
import { useState } from "react";
import { IoChevronDown, IoChevronForward, IoCloseOutline } from "react-icons/io5";
import { MdCancel } from "react-icons/md";
import type { TraceRecord } from "../Types/protocol";

type PacketInspectorProps = {
  trace: TraceRecord;
  onDrop: (traceId: string) => void;
  onClose: () => void;
};

const STATUS_BADGE: Record<TraceRecord["status"], string> = {
  "in-flight": "bg-blue-100 text-blue-800",
  completed: "bg-emerald-100 text-emerald-800",
  dropped: "bg-amber-500/20 text-amber-800",
  failed: "bg-red-100 text-red-800",
};

/**
 * Right-side floating Packet Inspector card showing hop timeline plus
 * collapsible Request and Response payloads.
 */
export function PacketInspector({
  trace,
  onDrop,
  onClose,
}: PacketInspectorProps) {
  const [showRequest, setShowRequest] = useState(true);
  const [showResponse, setShowResponse] = useState(true);

  const firstRequestHop = trace.hops.find((h) => !h.isReply);
  const lastReplyHop = [...trace.hops].reverse().find((h) => h.isReply);
  const requestPayload = firstRequestHop ? firstRequestHop.payload : trace.latestPayload;

  return (
    <Panel
      position="bottom-right"
      className="bg-white rounded-lg shadow-2xl border border-slate-200 w-80 max-h-[65vh] flex flex-col overflow-hidden"
    >
      {/* Header */}
      <div className="px-3 py-2 border-b border-slate-200 bg-slate-50 flex flex-row items-center justify-between gap-2">
        <div className="flex flex-row items-center gap-2 min-w-0">
          <span className="font-mono font-bold text-xs text-slate-800 truncate">
            {trace.label}
          </span>
          <span
            className={`text-[10px] font-bold uppercase px-1.5 py-0.5 rounded shrink-0 ${STATUS_BADGE[trace.status]}`}
          >
            {trace.status}
          </span>
        </div>
        <button
          type="button"
          title="Close packet inspector"
          onClick={onClose}
          className="cursor-pointer text-slate-500 hover:text-slate-800 shrink-0"
        >
          <IoCloseOutline size={18} />
        </button>
      </div>

      {/* Body */}
      <div className="nowheel p-3 overflow-y-auto flex flex-col gap-3 text-xs">
        <div className="flex flex-row justify-between text-slate-600">
          <span>
            Origin: <strong className="font-mono text-slate-800">{trace.origin}</strong>
          </span>
          <span className="text-[11px] text-slate-400">{trace.startedAt}</span>
        </div>

        {/* Drop Packet button (only when in-flight) */}
        {trace.status === "in-flight" && (
          <button
            type="button"
            onClick={() => onDrop(trace.traceId)}
            className="w-full py-1.5 px-3 bg-red-600 hover:bg-red-700 text-white font-semibold rounded flex flex-row items-center justify-center gap-1.5 cursor-pointer"
          >
            <MdCancel size={15} />
            <span>Drop Packet</span>
          </button>
        )}

        {/* Hop-by-hop timeline */}
        <div>
          <div className="text-[10px] font-bold uppercase text-slate-500 mb-1">
            Hop Timeline ({trace.hops.length})
          </div>
          <div className="flex flex-col gap-1 border-l-2 border-slate-200 pl-2.5">
            {trace.hops.map((hop, idx) => (
              <div key={idx} className="flex flex-row items-center justify-between gap-2 text-[11px]">
                <span className="font-mono text-slate-700">
                  {hop.from} → {hop.to}
                </span>
                <span
                  className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-semibold text-white ${
                    hop.isReply ? "bg-emerald-500" : "bg-blue-600"
                  }`}
                >
                  {hop.label}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Collapsible Request Payload */}
        <div className="border border-slate-200 rounded overflow-hidden">
          <button
            type="button"
            onClick={() => setShowRequest((v) => !v)}
            className="w-full px-2 py-1.5 bg-blue-50/70 hover:bg-blue-50 text-[10px] font-bold uppercase text-blue-700 flex flex-row items-center justify-between cursor-pointer"
          >
            <span>Request Payload</span>
            {showRequest ? <IoChevronDown size={13} /> : <IoChevronForward size={13} />}
          </button>
          {showRequest && (
            <pre className="bg-slate-900 text-slate-100 p-2 text-[11px] font-mono overflow-x-auto max-h-36 m-0">
              {JSON.stringify(requestPayload, null, 2)}
            </pre>
          )}
        </div>

        {/* Collapsible Response Payload (shown once a reply arrives) */}
        {lastReplyHop && (
          <div className="border border-slate-200 rounded overflow-hidden">
            <button
              type="button"
              onClick={() => setShowResponse((v) => !v)}
              className="w-full px-2 py-1.5 bg-emerald-50/70 hover:bg-emerald-50 text-[10px] font-bold uppercase text-emerald-700 flex flex-row items-center justify-between cursor-pointer"
            >
              <span>Response Payload</span>
              {showResponse ? <IoChevronDown size={13} /> : <IoChevronForward size={13} />}
            </button>
            {showResponse && (
              <pre className="bg-slate-900 text-slate-100 p-2 text-[11px] font-mono overflow-x-auto max-h-36 m-0">
                {JSON.stringify(lastReplyHop.payload, null, 2)}
              </pre>
            )}
          </div>
        )}
      </div>
    </Panel>
  );
}
