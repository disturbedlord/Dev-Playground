/**
 * @file ComponentRunner.ts
 * @description Main-thread wrapper around a single component's Web Worker.
 *
 * Each component on the canvas gets its own ComponentRunner when the user
 * clicks Run. The runner spawns the module worker, forwards `ToWorker`
 * commands into it, and translates `FromWorker` events into EventBus
 * notifications or engine routing calls.
 */

import Toast from "../Components/Toast";
import {
  LogLevel,
  type FromWorker,
  type LogEntry,
  type NodeStatsEvent,
  type SimMessage,
  type ToWorker,
} from "../Types/protocol";
import { uid } from "../utils/uid";
import type { EventBus } from "./EventBus";
import ComponentWorker from "./workers/ComponentWorker?worker&inline";

/**
 * Callbacks provided by SimulationEngine so a runner can route outgoing
 * messages without creating a circular import between runner and engine.
 */
export type RunnerCallbacks = {
  onSend: (msg: SimMessage) => void;
};

/**
 * Manages the lifecycle of one Web Worker representing a single canvas component.
 */
export class ComponentRunner {
  readonly id: string;
  readonly label: string;
  private worker: Worker;
  private bus: EventBus;
  private callbacks: RunnerCallbacks;
  private queue = 0;
  private handled = 0;
  private running = false;

  constructor(
    id: string,
    label: string,
    bus: EventBus,
    callbacks: RunnerCallbacks,
  ) {
    this.id = id;
    this.label = label;
    this.bus = bus;
    this.callbacks = callbacks;

    // Inline worker via Vite's `?worker&inline` (same-origin Blob URL) so it
    // never fails due to subpath hosting, CDN CORS, or missing asset paths.
    this.worker = new ComponentWorker();

    this.worker.onmessage = (event: MessageEvent<FromWorker>) => {
      this.handleWorkerMessage(event.data);
    };

    // Surface unexpected worker-level syntax or crash errors to the user.
    this.worker.onerror = (event: ErrorEvent) => {
      const details = [event.message, event.filename, event.lineno]
        .filter(Boolean)
        .join(" ");
      const message = details || "Unexpected worker error";
      this.emitLog(LogLevel.Error, message);
      Toast.Error({
        title: `Component '${this.label}' Error`,
        description: message,
      });
    };
  }

  /**
   * Send a typed command into the worker.
   */
  post(message: ToWorker): void {
    if (message.kind === "start") {
      this.running = true;
      this.emitStats();
    }
    this.worker.postMessage(message);
  }

  /**
   * Immediately terminate the underlying Web Worker.
   * Called on Stop or before loading a fresh simulation.
   */
  terminate(): void {
    this.running = false;
    this.worker.terminate();
  }

  private handleWorkerMessage(data: FromWorker): void {
    switch (data.kind) {
      case "send": {
        this.callbacks.onSend(data.msg);
        break;
      }
      case "log": {
        this.emitLog(data.level, data.data);
        break;
      }
      case "error": {
        this.emitLog(LogLevel.Error, data.message);
        Toast.Error({
          title: `Component '${this.label}' Error`,
          description: data.message,
        });
        break;
      }
      case "stats": {
        this.queue = data.queue;
        this.handled = data.handled;
        this.emitStats();
        break;
      }
      case "view": {
        this.bus.emit(`node-view:${this.id}`, data.data);
        break;
      }
      case "done": {
        this.running = false;
        this.emitStats();
        break;
      }
    }
  }

  private emitStats(): void {
    const stats: NodeStatsEvent = {
      queue: this.queue,
      handled: this.handled,
      running: this.running,
    };
    this.bus.emit(`node:${this.id}`, stats);
  }

  private emitLog(level: LogEntry["level"], data: unknown): void {
    const entry: LogEntry = {
      id: uid(),
      level,
      from: this.label,
      time: new Date().toLocaleTimeString(),
      data,
    };
    this.bus.emit("log", entry);
  }
}
