/**
 * @file shardedDb.ts
 * @description Built-in Sharded DB Router template that deterministically hashes
 * `payload.key` across connected downstream Database shards.
 */

import { TbDatabaseShare } from "react-icons/tb";
import type { Template } from "../types";

/**
 * Sharded DB Router template that hashes `payload.key` modulo the number of
 * connected shards and forwards each query to the owning shard.
 */
export const shardedDbTemplate: Template = {
  id: "shardedDb",
  name: "Sharded DB Router",
  description: "Hashes payload.key consistently across downstream DB shards",
  icon: TbDatabaseShare,
  color: "#B45309",
  builtIn: true,
  configSchema: [],
  code: `// ============================================================
// SHARDED DB ROUTER
// Real world: Vitess / Citus / DynamoDB partition router
//             directing each key to the shard that owns it.
// This sketch: computes a simple deterministic hash of
//              payload.key, picks targets[hash % targets.length],
//              and calls Forward() to that DB shard.
// ============================================================

function hashKey(str) {
  let h = 0;
  for (let i = 0; i < str.length; i++) {
    h = (h * 31 + str.charCodeAt(i)) >>> 0;
  }
  return h;
}

while (true) {
  const msg = await Receive();
  const targets = Targets();

  if (targets.length === 0) {
    Log("No DB shards connected!", LogLevel.Warning);
    Respond(msg, { error: "503 No shards" });
    continue;
  }

  const key = String(msg.payload?.key ?? "default");
  const shardIdx = hashKey(key) % targets.length;
  Forward(msg, targets[shardIdx]);
}
`,
};
