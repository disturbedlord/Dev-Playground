/**
 * @file messageQueue.ts
 * @description Built-in Message Queue (FIFO) template.
 */

import { MdQueue } from "react-icons/md";
import type { Template } from "../types";

/**
 * Message Queue template that immediately acknowledges producers and
 * asynchronously drains queued items to downstream consumers via `Emit()`.
 */
export const messageQueueTemplate: Template = {
  id: "messageQueue",
  name: "Message Queue",
  description: "FIFO buffer that acknowledges immediately and drains via Emit",
  icon: MdQueue,
  color: "#0891B2",
  builtIn: true,
  configSchema: [
    {
      key: "drainPerSec",
      label: "Drain rate (msg/sec)",
      type: "number",
      default: 2,
      help: "How many queued messages to emit downstream per second",
    },
  ],
  code: `// ============================================================
// MESSAGE QUEUE (FIFO)
// Real world: Kafka / RabbitMQ / SQS decoupling producers from
//             consumers so spikes don't overwhelm workers.
// This sketch:
//   Loop 1 (ingest): pushes incoming messages into a FIFO array
//                    and immediately replies { queued, depth }.
//   Loop 2 (drain):  pops items at 'drainPerSec' and calls
//                    Emit() round-robin to connected consumers.
// ============================================================

const queue = [];
SetView(queue);

const drainIntervalMs = Math.max(
  50,
  Math.round(1000 / Math.max(0.1, Number(config.drainPerSec) || 2)),
);

async function ingestLoop() {
  while (true) {
    const msg = await Receive();
    queue.push(msg.payload);
    SetView(queue);
    Log(\`Enqueued message (depth: \${queue.length})\`);
    Respond(msg, { queued: true, depth: queue.length });
  }
}

async function drainLoop() {
  let idx = 0;
  while (true) {
    await Sleep(drainIntervalMs);
    if (queue.length === 0) continue;

    const targets = Targets();
    if (targets.length === 0) {
      Log("Queue has items but no downstream consumers connected", LogLevel.Warning);
      continue;
    }

    const item = queue.shift();
    SetView(queue);
    const consumer = targets[idx++ % targets.length];
    Emit(consumer, item);
    Log(\`Drained 1 item to \${consumer} (remaining: \${queue.length})\`);
  }
}

await Promise.all([ingestLoop(), drainLoop()]);
`,
};
