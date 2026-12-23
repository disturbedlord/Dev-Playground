/**
 * @file cache.ts
 * @description Built-in Cache / Redis template (in-memory Map with TTL).
 */

import { SiRedis } from "react-icons/si";
import type { Template } from "../types";

/**
 * Cache / Redis template supporting read-through GET with TTL expiration
 * and write-through SET to a downstream Database.
 */
export const cacheTemplate: Template = {
  id: "cache",
  name: "Cache / Redis",
  description: "Fast in-memory Map with TTL and write-through",
  icon: SiRedis,
  color: "#DC2626",
  builtIn: true,
  configSchema: [
    {
      key: "ttlMs",
      label: "TTL (ms)",
      type: "number",
      default: 10000,
      help: "How long cached entries stay fresh",
    },
    {
      key: "latencyMs",
      label: "Cache latency (ms)",
      type: "number",
      default: 5,
      help: "Simulated in-memory lookup time",
    },
  ],
  code: `// ============================================================
// CACHE / REDIS (Map + TTL)
// Real world: Redis / Memcached sitting in front of a Database.
// This sketch: stores { value, expiresAt } in a Map.
//   - GET hit  -> responds immediately with cache: "HIT"
//   - GET miss -> fetches from downstream target, caches it,
//                 and responds with cache: "MISS"
//   - SET      -> writes through to downstream and updates cache
// ============================================================

const cache = new Map();

const ttlMs = Math.max(100, Number(config.ttlMs) || 10000);
const latencyMs = Math.max(0, Number(config.latencyMs) || 5);

function syncView() {
  const now = Date.now();
  const visible = new Map();
  for (const [k, v] of cache.entries()) {
    if (v.expiresAt > now) visible.set(k, v.value);
    else cache.delete(k);
  }
  SetView(visible);
}
syncView();

while (true) {
  const msg = await Receive();
  await Sleep(latencyMs);

  const req = msg.payload || {};
  const targets = Targets();
  const downstream = targets[0];

  if (req.op === "SET") {
    cache.set(req.key, { value: req.value, expiresAt: Date.now() + ttlMs });
    syncView();
    if (downstream) {
      const res = await Send(downstream, req);
      Respond(msg, { ...res, cache: "WRITE_THROUGH" });
    } else {
      Respond(msg, { ok: true, key: req.key, cache: "STORED" });
    }
    continue;
  }

  if (req.op === "DELETE") {
    cache.delete(req.key);
    syncView();
    if (downstream) await Send(downstream, req);
    Respond(msg, { ok: true, key: req.key, cache: "EVICTED" });
    continue;
  }

  // GET lookup
  const entry = cache.get(req.key);
  if (entry && entry.expiresAt > Date.now()) {
    Respond(msg, { key: req.key, value: entry.value, cache: "HIT" });
    continue;
  }
  if (entry) {
    cache.delete(req.key);
    syncView();
  }

  // Cache miss -> fetch from downstream if connected
  if (downstream) {
    const res = await Send(downstream, req);
    cache.set(req.key, { value: res?.value ?? null, expiresAt: Date.now() + ttlMs });
    syncView();
    Respond(msg, { ...(res || {}), cache: "MISS" });
  } else {
    Respond(msg, { key: req.key, value: null, cache: "MISS" });
  }
}
`,
};
