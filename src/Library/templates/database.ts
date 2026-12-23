/**
 * @file database.ts
 * @description Built-in Database template backed by an in-memory Map.
 */

import { FiDatabase } from "react-icons/fi";
import type { Template } from "../types";

/**
 * Database template storing key/value pairs in `state.data` and processing
 * one request at a time to illustrate single-writer / disk latency contention.
 */
export const databaseTemplate: Template = {
  id: "database",
  name: "Database",
  description: "In-memory key/value store with disk latency",
  icon: FiDatabase,
  color: "#D97706",
  builtIn: true,
  configSchema: [
    {
      key: "latencyMs",
      label: "Query latency (ms)",
      type: "number",
      default: 100,
      help: "Simulated disk / query time per operation",
    },
  ],
  code: `// ============================================================
// DATABASE (Key/Value Map)
// Real world: Postgres / MySQL / DynamoDB persisting data on disk.
// This sketch: stores records in an in-memory Map and handles
//              one query at a time with 'latencyMs' delay so
//              you can see queues build under load.
// ============================================================

const store = new Map();
SetView(store);

const latencyMs = Math.max(0, Number(config.latencyMs) || 100);

while (true) {
  const msg = await Receive();
  await Sleep(latencyMs);

  const req = msg.payload || {};
  if (req.op === "SET") {
    store.set(req.key, req.value);
    SetView(store);
    Respond(msg, { ok: true, op: "SET", key: req.key });
  } else if (req.op === "DELETE") {
    store.delete(req.key);
    SetView(store);
    Respond(msg, { ok: true, op: "DELETE", key: req.key });
  } else {
    // Default to GET
    const found = store.has(req.key);
    Respond(msg, {
      op: "GET",
      key: req.key,
      found,
      value: found ? store.get(req.key) : null,
    });
  }
}
`,
};
