/**
 * @file cdn.ts
 * @description Built-in CDN (read-only edge cache) template.
 */

import { TbWorld } from "react-icons/tb";
import type { Template } from "../types";

/**
 * CDN template simulating an edge cache keyed by `payload.key`.
 * Serves cached reads at low edge latency and pulls misses from origin.
 */
export const cdnTemplate: Template = {
  id: "cdn",
  name: "CDN",
  description: "Read-only edge cache that pulls misses from origin",
  icon: TbWorld,
  color: "#0D9488",
  builtIn: true,
  configSchema: [
    {
      key: "ttlMs",
      label: "Edge TTL (ms)",
      type: "number",
      default: 30000,
      help: "How long assets remain cached at the edge",
    },
    {
      key: "edgeLatencyMs",
      label: "Edge latency (ms)",
      type: "number",
      default: 10,
      help: "Simulated edge POP response time",
    },
  ],
  code: `// ============================================================
// CDN (Read-Only Edge Cache)
// Real world: Cloudflare / CloudFront caching static or GET
//             responses close to users.
// This sketch: caches GET responses by payload.key for 'ttlMs'.
//              Misses are fetched from the connected origin.
// ============================================================

const edgeCache = new Map();

const ttlMs = Math.max(100, Number(config.ttlMs) || 30000);
const edgeLatencyMs = Math.max(0, Number(config.edgeLatencyMs) || 10);

function syncView() {
  const now = Date.now();
  const visible = new Map();
  for (const [k, v] of edgeCache.entries()) {
    if (v.expiresAt > now) visible.set(k, v.value);
    else edgeCache.delete(k);
  }
  SetView(visible);
}
syncView();

while (true) {
  const msg = await Receive();
  await Sleep(edgeLatencyMs);

  const req = msg.payload || {};
  const key = req.key ?? "default";
  const targets = Targets();
  const origin = targets[0];

  // Serve cached GET hits directly from the edge.
  const hit = edgeCache.get(key);
  if (req.op !== "SET" && hit && hit.expiresAt > Date.now()) {
    Respond(msg, { key, value: hit.value, cdn: "HIT" });
    continue;
  }

  if (!origin) {
    Respond(msg, { key, value: null, cdn: "MISS_NO_ORIGIN" });
    continue;
  }

  // Pull from origin on miss (or pass writes through to origin).
  const originRes = await Send(origin, req);
  if (req.op !== "SET") {
    edgeCache.set(key, { value: originRes?.value ?? null, expiresAt: Date.now() + ttlMs });
    syncView();
  }
  Respond(msg, { ...(originRes || {}), cdn: "MISS" });
}
`,
};
