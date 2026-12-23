/**
 * @file rateLimiter.ts
 * @description Built-in Rate Limiter template using a token bucket.
 */

import { MdSpeed } from "react-icons/md";
import type { Template } from "../types";

/**
 * Rate Limiter template implementing a simple token bucket.
 * Allowed requests are forwarded downstream; excess requests receive HTTP 429.
 */
export const rateLimiterTemplate: Template = {
  id: "rateLimiter",
  name: "Rate Limiter",
  description: "Token bucket that forwards allowed traffic or returns 429",
  icon: MdSpeed,
  color: "#EA580C",
  builtIn: true,
  configSchema: [
    {
      key: "capacity",
      label: "Bucket capacity",
      type: "number",
      default: 5,
      help: "Maximum burst size (tokens in bucket)",
    },
    {
      key: "refillPerSec",
      label: "Refill rate (tokens/sec)",
      type: "number",
      default: 2,
      help: "Steady-state allowed requests per second",
    },
  ],
  code: `// ============================================================
// RATE LIMITER (Token Bucket)
// Real world: API Gateway / Envoy protecting backends from
//             traffic spikes or abusive clients.
// This sketch: maintains a token bucket that refills over time.
//              If at least 1 token is available, Forward() the
//              request; otherwise Respond() with { status: 429 }.
// ============================================================

const capacity = Math.max(1, Number(config.capacity) || 5);
const refillPerSec = Math.max(0.1, Number(config.refillPerSec) || 2);

let tokens = capacity;
let lastRefill = Date.now();

while (true) {
  const msg = await Receive();

  // Refill tokens based on elapsed time since last check.
  const now = Date.now();
  const elapsedSec = (now - lastRefill) / 1000;
  tokens = Math.min(capacity, tokens + elapsedSec * refillPerSec);
  lastRefill = now;

  const targets = Targets();
  if (targets.length === 0) {
    Log("No downstream target connected!", LogLevel.Warning);
    Respond(msg, { status: 503, error: "No downstream target" });
    continue;
  }

  if (tokens >= 1) {
    tokens -= 1;
    Forward(msg, targets[0]);
  } else {
    Log("Rate limit exceeded -> 429", LogLevel.Warning);
    Respond(msg, { status: 429, error: "Too Many Requests" });
  }
}
`,
};
