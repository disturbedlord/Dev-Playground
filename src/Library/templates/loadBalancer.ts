/**
 * @file loadBalancer.ts
 * @description Built-in Load Balancer template with round-robin/random
 * distribution and automatic failover when a backend node is killed.
 */

import { TbArrowsSplit2 } from "react-icons/tb";
import type { Template } from "../types";

/**
 * Health-aware Load Balancer template.
 * Uses `Send()` with fast failover: if a backend is killed (Connection refused),
 * it marks that backend unhealthy for a short cooldown and retries the next healthy one.
 */
export const loadBalancerTemplate: Template = {
  id: "loadBalancer",
  name: "Load Balancer",
  description: "Round-robin or random routing with automatic failover on dead nodes",
  icon: TbArrowsSplit2,
  color: "#7C3AED",
  builtIn: true,
  configSchema: [
    {
      key: "strategy",
      label: "Strategy",
      type: "string",
      default: "round-robin",
      help: '"round-robin" or "random"',
    },
    {
      key: "unhealthyCooldownMs",
      label: "Unhealthy cooldown (ms)",
      type: "number",
      default: 4000,
      help: "How long to skip a dead backend before retrying it",
    },
  ],
  code: `// ============================================================
// LOAD BALANCER (Health-Aware)
// Real world: Nginx / HAProxy / ALB distributing traffic across
//             backends and automatically failing over when one dies.
// This sketch: handles each request concurrently (without blocking
//              the receive loop). If a backend fast-fails (killed),
//              it skips that backend for 'unhealthyCooldownMs' and
//              retries the next healthy backend automatically.
// ============================================================

let index = 0;
const unhealthyUntil = new Map();
const cooldownMs = Math.max(500, Number(config.unhealthyCooldownMs) || 4000);

async function dispatchRequest(msg) {
  const allTargets = Targets();
  if (allTargets.length === 0) {
    Log("No downstream targets connected!", LogLevel.Warning);
    Respond(msg, { status: 503, error: "No backends" });
    return;
  }

  const now = Date.now();
  // Prefer healthy backends; fall back to all if every backend is marked unhealthy.
  const healthy = allTargets.filter((id) => (unhealthyUntil.get(id) ?? 0) <= now);
  const pool = healthy.length > 0 ? healthy : allTargets;

  // Try up to pool.length backends so a single dead server fails over seamlessly.
  for (let attempt = 0; attempt < pool.length; attempt++) {
    const pick =
      config.strategy === "random"
        ? pool[Math.floor(Math.random() * pool.length)]
        : pool[(index++ + attempt) % pool.length];

    try {
      const res = await Send(pick, msg.payload);
      Respond(msg, res);
      return;
    } catch (err) {
      unhealthyUntil.set(pick, Date.now() + cooldownMs);
      Log(\`Backend \${pick} failed (\${err.message}) -> failing over\`, LogLevel.Warning);
    }
  }

  Respond(msg, { status: 503, error: "All backends failed" });
}

while (true) {
  const msg = await Receive();
  // Fire concurrently so the LB never blocks waiting on a single backend.
  dispatchRequest(msg);
}
`,
};
