/**
 * @file ApiDocsModal.tsx
 * @description Interactive reference modal documenting all Component Worker
 * scripting APIs and Display UI iframe APIs, including their arguments,
 * return types, and copy-ready code examples.
 */

import { useState } from "react";
import { IoCloseOutline } from "react-icons/io5";
import { MdMenuBook } from "react-icons/md";

type ApiDocsModalProps = {
  onClose: () => void;
};

type ApiDocItem = {
  signature: string;
  args: string;
  returns: string;
  summary: string;
  example: string;
};

const WORKER_APIS: ApiDocItem[] = [
  {
    signature: "await Receive()",
    args: "none",
    returns: "Promise<{ id, from, origin, path, payload }>",
    summary: "Suspends the loop until the next incoming message arrives in this component's inbox.",
    example: `while (true) {
  const msg = await Receive();
  Log("Got payload from " + msg.from);
}`,
  },
  {
    signature: "await Send(to, payload, options?)",
    args: "to: string (target ID), payload: any, options?: { timeoutMs?: number }",
    returns: "Promise<any> (resolves with target's Respond() payload)",
    summary: "Sends a request along a connected outgoing edge and waits for a reply. Scales & pauses automatically with simulation speed.",
    example: `const db = Targets()[0];
const res = await Send(db, { op: "GET", key: "user-1" }, { timeoutMs: 8000 });`,
  },
  {
    signature: "Respond(msg, payload)",
    args: "msg: SimMessage (from Receive), payload: any",
    returns: "void",
    summary: "Sends a reply back to msg.origin along the reversed path, resolving the original caller's Send() promise.",
    example: `const msg = await Receive();
Respond(msg, { ok: true, value: "hello" });`,
  },
  {
    signature: "Forward(msg, to)",
    args: "msg: SimMessage (from Receive), to: string (target ID)",
    returns: "void",
    summary: "Passes a request onward without blocking (ideal for Load Balancers, API Gateways, and Rate Limiters). Preserves msg.origin.",
    example: `const targets = Targets();
Forward(msg, targets[0]);`,
  },
  {
    signature: "Emit(to, payload)",
    args: "to: string (target ID), payload: any",
    returns: "void",
    summary: "Fire-and-forget send with no reply expected (ideal for Message Queues and Pub/Sub fan-out).",
    example: `for (const sub of Targets()) {
  Emit(sub, { event: "order_created", id: 42 });
}`,
  },
  {
    signature: "await Sleep(ms)",
    args: "ms: number",
    returns: "Promise<void>",
    summary: "Pauses the current async loop for ms milliseconds (scaled by simulation speed and frozen when paused).",
    example: `await Sleep(Number(config.processingMs) || 200);`,
  },
  {
    signature: "SetView(data)",
    args: "data: Map | Object | Array | string | null",
    returns: "void",
    summary: "Updates the component's toggleable Live Data drawer on the canvas (Map/Object -> KV table, Array -> list, string -> text).",
    example: `const store = new Map();
store.set("abc123", "https://example.com");
SetView(store);`,
  },
  {
    signature: "Log(data, level?)",
    args: 'data: any, level?: LogLevel.Info | LogLevel.Warning | LogLevel.Error',
    returns: "void",
    summary: "Appends a timestamped entry to the Log Viewer.",
    example: `Log("Cache miss for key-1", LogLevel.Warning);`,
  },
  {
    signature: "Targets() / TargetInfo()",
    args: "none",
    returns: "string[]  |  Array<{ id, label, edgeLabel }>",
    summary: "Returns currently alive downstream component IDs (or rich metadata including edge labels). Automatically excludes killed nodes.",
    example: `const match = TargetInfo().find((t) => t.edgeLabel === "/users");
if (match) Forward(msg, match.id);`,
  },
  {
    signature: "await Import(pkg)",
    args: 'pkg: string (npm package like "nanoid", "lodash-es", "lru-cache@10", "marked", or HTTPS ESM URL)',
    returns: "Promise<Module>",
    summary: "Dynamically loads any browser/ESM-compatible npm package from esm.sh (cached). Works identically in both Component Workers and Display <script>. Node-only packages (fs/net) are not supported.",
    example: `const { nanoid } = await Import("nanoid");
const code = nanoid(6);`,
  },
  {
    signature: "config & self",
    args: "globals",
    returns: "config: Record<string, any>  |  self: { id, label }",
    summary: "Read parameter values from the Config tab via config.<key>, and inspect this node's technical ID & label via self.",
    example: `Log(\`\${self.label} (\${self.id}) latency=\${config.latencyMs}ms\`);`,
  },
];

const DISPLAY_APIS: ApiDocItem[] = [
  {
    signature: "await Send(payload, options?)  |  await Send(to, payload, options?)",
    args: "to?: string (defaults to Targets()[0]), payload: any, options?: { timeoutMs?: number }",
    returns: "Promise<any>",
    summary: "Sends a request directly from Display to any connected backend component (no separate Client node needed) and resolves with its Respond() value.",
    example: `const res = await Send({ op: "SHORTEN", longUrl: "https://example.com" });
document.getElementById("out").textContent = res.shortUrl;`,
  },
  {
    signature: "Emit(payload)  |  Emit(to, payload)",
    args: "to?: string (defaults to Targets()[0]), payload: any",
    returns: "void",
    summary: "Fire-and-forget message to a connected downstream component.",
    example: `Emit({ event: "button_clicked" });`,
  },
  {
    signature: "Targets()  |  TargetInfo()",
    args: "none",
    returns: "string[]  |  Array<{ id, label, edgeLabel }>",
    summary: "Returns currently alive downstream targets connected to this Display.",
    example: `const targets = Targets();
if (targets.length) await Send(targets[0], { op: "GET", key: "k1" });`,
  },
  {
    signature: "onMessage(callback)",
    args: "callback: (payload: any) => void",
    returns: "void",
    summary: "Registers a listener for unsolicited messages pushed to this Display.",
    example: `onMessage((data) => {
  console.log("Pushed update:", data);
});`,
  },
  {
    signature: "Log(data, level?)",
    args: 'data: any, level?: "Info" | "Warning" | "Error"',
    returns: "void",
    summary: "Writes a log entry from the Display iframe into the main Log Viewer.",
    example: `Log("User clicked Shorten", "Info");`,
  },
];

/**
 * Modal reference guide for component & Display UI scripting APIs.
 */
export function ApiDocsModal({ onClose }: ApiDocsModalProps) {
  const [tab, setTab] = useState<"worker" | "display">("worker");
  const items = tab === "worker" ? WORKER_APIS : DISPLAY_APIS;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-6"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-xl shadow-2xl border border-slate-200 w-[760px] max-w-[94vw] max-h-[85vh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-4 py-3 border-b border-slate-200 bg-slate-50 flex flex-row items-center justify-between">
          <div className="flex flex-row items-center gap-2">
            <MdMenuBook size={20} className="text-blue-600" />
            <h2 className="font-bold text-sm text-slate-800">
              Scripting API Reference
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer text-slate-500 hover:text-slate-900"
          >
            <IoCloseOutline size={22} />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex flex-row border-b border-slate-200 px-4 bg-slate-50/70">
          <button
            type="button"
            onClick={() => setTab("worker")}
            className={`px-3 py-2 text-xs font-semibold border-b-2 cursor-pointer ${
              tab === "worker"
                ? "border-blue-600 text-blue-600"
                : "border-transparent text-slate-500 hover:text-slate-800"
            }`}
          >
            Component Worker APIs ({WORKER_APIS.length})
          </button>
          <button
            type="button"
            onClick={() => setTab("display")}
            className={`px-3 py-2 text-xs font-semibold border-b-2 cursor-pointer ${
              tab === "display"
                ? "border-blue-600 text-blue-600"
                : "border-transparent text-slate-500 hover:text-slate-800"
            }`}
          >
            Display UI (&lt;script&gt;) APIs ({DISPLAY_APIS.length})
          </button>
        </div>

        {/* API cards */}
        <div className="p-4 overflow-y-auto flex flex-col gap-3">
          {items.map((api) => (
            <div
              key={api.signature}
              className="border border-slate-200 rounded-lg p-3 bg-slate-50/40"
            >
              <div className="flex flex-row flex-wrap items-baseline justify-between gap-2 mb-1">
                <code className="text-xs font-mono font-bold text-blue-700 bg-blue-50 px-2 py-0.5 rounded">
                  {api.signature}
                </code>
                <span className="text-[11px] font-mono text-slate-500">
                  → {api.returns}
                </span>
              </div>
              <div className="text-[11px] text-slate-500 mb-1">
                <strong className="text-slate-700">Args:</strong> {api.args}
              </div>
              <p className="text-xs text-slate-700 mb-2">{api.summary}</p>
              <pre className="bg-slate-900 text-slate-100 rounded p-2.5 text-[11px] font-mono overflow-x-auto">
                {api.example}
              </pre>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
