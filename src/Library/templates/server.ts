/**
 * @file server.ts
 * @description Built-in Server / API template with configurable concurrency.
 */

import { HiServer } from "react-icons/hi2";
import type { Template } from "../types";

/**
 * Server / API template. Spawns `config.workers` concurrent loops, each
 * processing one request at a time and optionally calling a downstream target.
 */
export const serverTemplate: Template = {
  id: "server",
  name: "Server / API",
  description: "Processes requests with configurable latency and worker count",
  icon: HiServer,
  color: "#059669",
  builtIn: true,
  configSchema: [
    {
      key: "processingMs",
      label: "Processing time (ms)",
      type: "number",
      default: 200,
      help: "Simulated CPU/work time per request",
    },
    {
      key: "workers",
      label: "Concurrent workers",
      type: "number",
      default: 1,
      help: "How many requests this server can handle in parallel",
    },
  ],
  code: `// ============================================================
// SERVER / API
// Real world: an application server with a fixed worker/thread
//             pool handling requests and calling a DB or cache.
// This sketch: starts 'workers' concurrent loops. Each loop
//              pulls one message, sleeps 'processingMs', calls
//              the first connected target (if any), and responds.
// ============================================================

const workerCount = Math.max(1, Number(config.workers) || 1);
const processingMs = Math.max(0, Number(config.processingMs) || 200);

async function workerLoop() {
  while (true) {
    const msg = await Receive();

    // Simulate application work (parsing, business logic, serialization).
    await Sleep(processingMs);

    const targets = Targets();
    if (targets.length > 0) {
      try {
        const downstream = await Send(targets[0], msg.payload);
        Respond(msg, { ok: true, by: self.label, downstream });
      } catch (err) {
        Log(\`Downstream error: \${err.message}\`, LogLevel.Error);
        Respond(msg, { ok: false, error: err.message });
      }
    } else {
      Respond(msg, { ok: true, by: self.label });
    }
  }
}

// Launch all worker loops concurrently.
await Promise.all(Array.from({ length: workerCount }, () => workerLoop()));
`,
};
