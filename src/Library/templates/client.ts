/**
 * @file client.ts
 * @description Built-in Client template supporting both automatic traffic
 * generation ("auto") and on-demand mode ("on-demand") when driven by a
 * connected Display UI component.
 */

import { MdDevices } from "react-icons/md";
import type { Template } from "../types";

/**
 * Client template:
 * - `mode = "auto"`: fires GET/SET requests at `config.rps`.
 * - `mode = "on-demand"`: waits for requests from a connected Display UI,
 *   forwards them to the downstream backend, and replies back to the Display.
 */
export const clientTemplate: Template = {
  id: "client",
  name: "Client",
  description: "Auto traffic generator or on-demand API client for a Display UI",
  icon: MdDevices,
  color: "#2563EB",
  builtIn: true,
  configSchema: [
    {
      key: "mode",
      label: "Mode",
      type: "string",
      default: "auto",
      help: '"auto" (traffic loop) or "on-demand" (driven by a Display UI)',
    },
    {
      key: "rps",
      label: "Requests / sec (auto)",
      type: "number",
      default: 1,
      help: "How many requests to fire per second in auto mode",
    },
    {
      key: "readRatio",
      label: "Read ratio (0-1)",
      type: "number",
      default: 0.8,
      help: "Probability of GET vs SET in auto mode",
    },
    {
      key: "keySpace",
      label: "Key space size",
      type: "number",
      default: 10,
      help: "Number of distinct keys (key-1 .. key-N)",
    },
    {
      key: "count",
      label: "Total requests (auto)",
      type: "number",
      default: 20,
      help: "How many requests to send before stopping in auto mode",
    },
  ],
  code: `// ============================================================
// CLIENT (Auto Traffic Generator OR On-Demand Display Bridge)
// Real world: browser/mobile API client sending requests into
//             your backend system.
// This sketch:
//   - mode === "on-demand": waits for Receive() from a Display
//     UI, sends the payload downstream, and calls Respond()
//     back to the Display.
//   - mode === "auto": fires 'count' GET/SET requests at 'rps'.
// ============================================================

const targets = Targets();
if (targets.length === 0) {
  Log("Connect Client to a downstream component first!", LogLevel.Warning);
  return;
}

const target = targets[0];

if (config.mode === "on-demand") {
  Log("Client running in on-demand mode (waiting for Display UI)...");

  // Handle each incoming Display request concurrently so bursts reach
  // downstream components (like a Rate Limiter) simultaneously instead of
  // queuing one-by-one inside Client.
  async function handleDisplayRequest(msg) {
    const startedAt = Date.now();
    try {
      const res = await Send(target, msg.payload);
      Log({ rttMs: Date.now() - startedAt, req: msg.payload, res });
      Respond(msg, res);
    } catch (err) {
      Log(\`Request failed: \${err.message}\`, LogLevel.Warning);
      Respond(msg, { ok: false, error: err.message });
    }
  }

  while (true) {
    const msg = await Receive();
    handleDisplayRequest(msg);
  }
}

// Default: "auto" traffic generator loop
const intervalMs = Math.max(50, Math.round(1000 / Math.max(0.1, Number(config.rps) || 1)));
const count = Number(config.count) || 20;
const readRatio = Number(config.readRatio ?? 0.8);
const keySpace = Math.max(1, Number(config.keySpace) || 10);

const inflight = [];

for (let i = 1; i <= count; i++) {
  const isRead = Math.random() < readRatio;
  const key = \`key-\${Math.floor(Math.random() * keySpace) + 1}\`;
  const payload = isRead
    ? { op: "GET", key }
    : { op: "SET", key, value: \`v-\${i}\` };

  const startedAt = Date.now();

  const p = Send(target, payload)
    .then((res) => {
      const rtt = Date.now() - startedAt;
      Log({ req: i, op: payload.op, key, rttMs: rtt, res });
    })
    .catch((err) => {
      Log(\`Req #\${i} (\${payload.op} \${key}) failed: \${err.message}\`, LogLevel.Warning);
    });

  inflight.push(p);
  await Sleep(intervalMs);
}

await Promise.allSettled(inflight);
Log(\`Finished sending \${count} requests.\`);
`,
};
