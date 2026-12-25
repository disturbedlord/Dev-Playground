/**
 * @file ComponentWorker.ts
 * @description Web Worker sandbox runtime for a single canvas component.
 *
 * Each component runs its own isolated JS loop inside a dedicated Web Worker.
 * This file handles:
 * - Receiving `init`, `start`, and `deliver` commands from ComponentRunner.
 * - Instant promise wakeups for `Receive()` and `Send()` (zero polling).
 * - Exposing the component scripting API (`Receive`, `Send`, `Respond`,
 *   `Forward`, `Emit`, `Sleep`, `Log`, `Targets`, `config`, `state`, `self`,
 *   `LogLevel`, plus an `Engine` alias for backward compatibility).
 * - Reporting live queue depth and handled count back to the main thread.
 */

import {
  LogLevel,
  type FromWorker,
  type LogLevelType,
  type NodeViewData,
  type SimMessage,
  type TargetInfo,
  type ToWorker,
} from "../../Types/protocol";
import { uid } from "../../utils/uid";

// ============================================================================
// Worker-local state
// ============================================================================

type ComponentInit = {
  id: string;
  label: string;
  code: string;
  config: Record<string, number | string | boolean>;
};

let component: ComponentInit = {
  id: "uninitialized",
  label: "Uninitialized",
  code: "",
  config: {},
};

/** Downstream component IDs connected by outgoing edges from this node. */
let targets: string[] = [];

/** Rich metadata for each connected downstream component, returned by `TargetInfo()`. */
let targetInfoList: TargetInfo[] = [];

/** All connected peer IDs (either edge direction) allowed for Send/Emit/Forward. */
let neighbors: string[] = [];

/** Unread incoming non-reply messages waiting for `Receive()`. */
const inbox: SimMessage[] = [];

/** Resolvers for `Receive()` calls currently waiting on an empty inbox. */
const receiveWaiters: Array<(msg: SimMessage) => void> = [];

/** In-flight `Send()` requests keyed by their message ID, awaiting a reply. */
const pendingReplies = new Map<
  string,
  {
    resolve: (payload: unknown) => void;
    reject: (err: Error) => void;
    to: string;
    remainingMs: number;
    startedAt: number;
    timer: ReturnType<typeof setTimeout> | null;
  }
>();

/** In-flight `Sleep()` timers so pausing/speed changes freeze or scale sleeps too. */
const pendingSleeps = new Map<
  string,
  {
    resolve: () => void;
    remainingMs: number;
    startedAt: number;
    timer: ReturnType<typeof setTimeout> | null;
  }
>();

/** Live simulation speed & pause state pushed from SimulationEngine. */
let simPaused = false;
let simSpeed = 1;

/** Total number of incoming messages consumed via `Receive()`. */
let handled = 0;

// ============================================================================
// Helpers for talking to the main thread
// ============================================================================

function post(message: FromWorker): void {
  self.postMessage(message);
}

function reportStats(): void {
  post({ kind: "stats", queue: inbox.length, handled });
}

/**
 * Measure the exact line offset prepended by `new AsyncFunction(...)` in this
 * browser engine so stack trace line numbers match Monaco Editor 1-for-1.
 */
const ASYNC_FN_LINE_OFFSET: number = (() => {
  try {
    // Probe via Function (same 2-line wrapper header as AsyncFunction in V8/SpiderMonkey/JSC).
    const syncStack = String(new Function("return new Error().stack || '';")());
    const m =
      syncStack.match(/<anonymous>:(\d+):(\d+)/) ??
      syncStack.match(/Function:(\d+):(\d+)/);
    return m ? Math.max(0, Number(m[1]) - 1) : 2;
  } catch {
    return 2;
  }
})();

/**
 * Extract the user-script line & column from a V8/Firefox stack trace,
 * subtracting `ASYNC_FN_LINE_OFFSET` to map back to Monaco Editor line numbers.
 */
function extractUserLocation(stack?: string): string {
  if (!stack) return "";
  const match =
    stack.match(/<anonymous>:(\d+):(\d+)/) ??
    stack.match(/Function:(\d+):(\d+)/);
  if (!match) return "";
  const line = Math.max(1, Number(match[1]) - ASYNC_FN_LINE_OFFSET);
  const col = Number(match[2]);
  return ` (line ${line}:${col})`;
}

/** Format an unknown thrown value into a concise, readable error string with line number. */
function formatError(err: unknown): string {
  if (err instanceof Error) {
    const base =
      err.name && err.message
        ? `${err.name}: ${err.message}`
        : err.message || err.name;
    return `${base}${extractUserLocation(err.stack)}`;
  }
  return String(err);
}

// ============================================================================
// Global worker error & console forwarding -> LogViewer
// ============================================================================

// Stream uncaught synchronous/timer errors (e.g. inside setTimeout/setInterval) to LogViewer.
self.addEventListener("error", (event: ErrorEvent) => {
  const loc =
    event.lineno && !event.error
      ? ` (line ${Math.max(1, event.lineno - 2)}${event.colno ? `:${event.colno}` : ""})`
      : "";
  const msg = event.error
    ? formatError(event.error)
    : `${event.message || "Uncaught worker error"}${loc}`;
  post({ kind: "log", level: LogLevel.Error, data: msg });
});

// Stream unhandled Promise rejections (e.g. unawaited Send() or async helpers) to LogViewer.
self.addEventListener("unhandledrejection", (event: PromiseRejectionEvent) => {
  post({
    kind: "log",
    level: LogLevel.Error,
    data: `Unhandled rejection: ${formatError(event.reason)}`,
  });
});

// Forward console.error / console.warn from user code & imported npm packages to LogViewer.
const origConsoleError = console.error.bind(console);
const origConsoleWarn = console.warn.bind(console);
const formatConsoleArgs = (args: unknown[], callerLoc: string): unknown => {
  const formatted = args.map((a) => (a instanceof Error ? formatError(a) : a));
  if (formatted.length === 1 && typeof formatted[0] === "string") {
    return `${formatted[0]}${callerLoc}`;
  }
  return callerLoc ? [...formatted, callerLoc.trim()] : formatted;
};

console.error = (...args: unknown[]) => {
  origConsoleError(...args);
  const callerLoc = extractUserLocation(new Error().stack);
  post({
    kind: "log",
    level: LogLevel.Error,
    data: formatConsoleArgs(args, callerLoc),
  });
};
console.warn = (...args: unknown[]) => {
  origConsoleWarn(...args);
  const callerLoc = extractUserLocation(new Error().stack);
  post({
    kind: "log",
    level: LogLevel.Warning,
    data: formatConsoleArgs(args, callerLoc),
  });
};

// ============================================================================
// Main-thread message handler
// ============================================================================

self.onmessage = (event: MessageEvent<ToWorker>) => {
  const data = event.data;

  switch (data.kind) {
    case "init": {
      component = data.component;
      targets = data.targets;
      targetInfoList = data.targetInfo ?? [];
      neighbors = data.neighbors ?? data.targets;
      break;
    }
    case "start": {
      void executeUserCode();
      break;
    }
    case "deliver": {
      handleDelivery(data.msg);
      break;
    }
    case "targets": {
      // Keep Targets() / TargetInfo() and bidirectional neighbors in sync when peers die/revive.
      targets = data.targets;
      targetInfoList = data.targetInfo;
      neighbors = data.neighbors ?? data.targets;
      break;
    }
    case "control": {
      updateControl(data.paused, data.speed);
      break;
    }
  }
};

/**
 * Pause, resume, or rescale all pending `Send()` timeouts when simulation
 * speed or pause state changes so slowing down never causes false timeouts.
 */
function updateControl(nextPaused: boolean, nextSpeed: number): void {
  const now = Date.now();
  const prevSpeed = simSpeed;
  const prevPaused = simPaused;
  simPaused = nextPaused;
  simSpeed = Math.max(0.1, nextSpeed);

  for (const [id, entry] of pendingReplies.entries()) {
    // Capture elapsed real time if the timer was actively running.
    if (!prevPaused && entry.timer) {
      clearTimeout(entry.timer);
      entry.timer = null;
      entry.remainingMs = Math.max(0, entry.remainingMs - (now - entry.startedAt));
    }

    // Rescale remaining time if speed changed.
    if (prevSpeed !== simSpeed) {
      entry.remainingMs = Math.round((entry.remainingMs * prevSpeed) / simSpeed);
    }

    if (!simPaused) {
      entry.startedAt = now;
      entry.timer = setTimeout(() => {
        pendingReplies.delete(id);
        entry.reject(new Error(`Timeout waiting for ${entry.to}`));
      }, entry.remainingMs);
    }
  }

  for (const [id, entry] of pendingSleeps.entries()) {
    if (!prevPaused && entry.timer) {
      clearTimeout(entry.timer);
      entry.timer = null;
      entry.remainingMs = Math.max(0, entry.remainingMs - (now - entry.startedAt));
    }
    if (prevSpeed !== simSpeed) {
      entry.remainingMs = Math.round((entry.remainingMs * prevSpeed) / simSpeed);
    }
    if (!simPaused) {
      entry.startedAt = now;
      entry.timer = setTimeout(() => {
        pendingSleeps.delete(id);
        entry.resolve();
      }, entry.remainingMs);
    }
  }
}

/**
 * Route an incoming message delivered by SimulationEngine:
 * 1. If it's a reply matching a pending `Send()`, resolve that promise immediately.
 * 2. Otherwise, if a `Receive()` call is already awaiting, wake it up immediately.
 * 3. Otherwise, enqueue it in `inbox` until the component calls `Receive()`.
 */
function handleDelivery(msg: SimMessage): void {
  if (msg.isReply && msg.replyTo && pendingReplies.has(msg.replyTo)) {
    const entry = pendingReplies.get(msg.replyTo)!;
    if (entry.timer) clearTimeout(entry.timer);
    pendingReplies.delete(msg.replyTo);
    // Fast-fail replies (e.g. killed target) carry an `error` string -> reject Send().
    if (msg.error) {
      entry.reject(new Error(msg.error));
    } else {
      entry.resolve(msg.payload);
    }
    return;
  }

  const waiter = receiveWaiters.shift();
  if (waiter) {
    handled += 1;
    reportStats();
    waiter(msg);
  } else {
    inbox.push(msg);
    reportStats();
  }
}

// ============================================================================
// User-facing Component API & execution
// ============================================================================

/** Cached dynamic ESM imports per worker so repeated `Import("pkg")` calls are instant. */
const importCache = new Map<string, Promise<unknown>>();

/**
 * Dynamically load any browser/ESM-compatible npm package via `https://esm.sh/<pkg>`
 * (or a direct HTTPS URL).
 */
function Import(specifier: string): Promise<unknown> {
  const trimmed = specifier.trim();
  if (!trimmed) return Promise.reject(new Error("Import() requires a package name"));
  const url = /^https?:\/\//i.test(trimmed)
    ? trimmed
    : `https://esm.sh/${trimmed}`;

  const cached = importCache.get(url);
  if (cached) return cached;

  const promise = import(/* @vite-ignore */ url).catch((err: unknown) => {
    importCache.delete(url);
    const msg = err instanceof Error ? err.message : String(err);
    throw new Error(`Failed to import '${trimmed}' from ${url}: ${msg}`);
  });
  importCache.set(url, promise);
  return promise;
}

/**
 * Ensure `to` is a valid outgoing edge target before sending/forwarding/emitting.
 * Throwing immediately in the worker gives fast, clear feedback in the logs.
 */
function assertConnected(to: string): void {
  if (!neighbors.includes(to)) {
    throw new Error(`Not connected to ${to}`);
  }
}

async function executeUserCode(): Promise<void> {
  const Receive = (): Promise<SimMessage> => {
    const next = inbox.shift();
    if (next) {
      handled += 1;
      reportStats();
      return Promise.resolve(next);
    }
    return new Promise<SimMessage>((resolve) => {
      receiveWaiters.push(resolve);
    });
  };

  const Send = (
    to: string,
    payload: unknown,
    options: { timeoutMs?: number } = {},
  ): Promise<unknown> => {
    assertConnected(to);

    const timeoutMs = options.timeoutMs ?? 10000;
    const id = uid();
    const msg: SimMessage = {
      id,
      from: component.id,
      to,
      origin: component.id,
      isReply: false,
      path: [component.id, to],
      payload,
    };

    return new Promise<unknown>((resolve, reject) => {
      const scaledMs = Math.round(timeoutMs / simSpeed);
      const entry = {
        resolve,
        reject,
        to,
        remainingMs: scaledMs,
        startedAt: Date.now(),
        timer: null as ReturnType<typeof setTimeout> | null,
      };
      if (!simPaused) {
        entry.timer = setTimeout(() => {
          pendingReplies.delete(id);
          reject(new Error(`Timeout waiting for ${to}`));
        }, scaledMs);
      }

      pendingReplies.set(id, entry);
      post({ kind: "send", msg });
    });
  };

  const Respond = (request: SimMessage, payload: unknown): void => {
    const reply: SimMessage = {
      id: uid(),
      replyTo: request.id,
      isReply: true,
      from: component.id,
      to: request.origin,
      origin: component.id,
      // Reverse the request's traversed path so dots animate back along the exact route.
      path: [...request.path].reverse(),
      payload,
    };
    post({ kind: "send", msg: reply });
  };

  const Forward = (request: SimMessage, to: string): void => {
    assertConnected(to);
    const forwarded: SimMessage = {
      ...request,
      from: component.id,
      to,
      // Keep original `id` and `origin` so the final responder replies directly to the caller.
      path: [...request.path, to],
    };
    post({ kind: "send", msg: forwarded });
  };

  const Emit = (to: string, payload: unknown): void => {
    assertConnected(to);
    const msg: SimMessage = {
      id: uid(),
      from: component.id,
      to,
      origin: component.id,
      isReply: false,
      path: [component.id, to],
      payload,
    };
    post({ kind: "send", msg });
  };

  const Sleep = (ms: number): Promise<void> =>
    new Promise((resolve) => {
      const id = uid();
      const scaledMs = Math.round(Math.max(0, ms) / simSpeed);
      const entry = {
        resolve,
        remainingMs: scaledMs,
        startedAt: Date.now(),
        timer: null as ReturnType<typeof setTimeout> | null,
      };
      if (!simPaused) {
        entry.timer = setTimeout(() => {
          pendingSleeps.delete(id);
          resolve();
        }, scaledMs);
      }
      pendingSleeps.set(id, entry);
    });

  const Log = (data: unknown, level: LogLevelType = LogLevel.Info): void => {
    post({ kind: "log", level, data });
  };

  /**
   * Push live data (a Map, plain object, Array, or custom text string) to this
   * component's toggleable Data View drawer on the canvas.
   */
  const SetView = (data: unknown): void => {
    if (data === null || data === undefined) {
      post({ kind: "view", data: null });
      return;
    }
    const fmt = (v: unknown): string => {
      if (typeof v === "string") return v;
      try {
        return JSON.stringify(v);
      } catch {
        return String(v);
      }
    };

    let normalized: NodeViewData;
    if (typeof data === "string") {
      normalized = { kind: "text", text: data };
    } else if (Array.isArray(data)) {
      normalized = { kind: "list", items: data.map(fmt) };
    } else if (data instanceof Map) {
      normalized = {
        kind: "kv",
        rows: [...data.entries()].map(([k, v]) => ({
          key: String(k),
          value: fmt(v),
        })),
      };
    } else if (typeof data === "object") {
      normalized = {
        kind: "kv",
        rows: Object.entries(data as Record<string, unknown>).map(([k, v]) => ({
          key: k,
          value: fmt(v),
        })),
      };
    } else {
      normalized = { kind: "text", text: String(data) };
    }

    post({ kind: "view", data: normalized });
  };

  const Targets = (): string[] => [...targets];

  const TargetInfo = (): TargetInfo[] =>
    targetInfoList.map((info) => ({ ...info }));

  const componentSelf = { id: component.id, label: component.label };

  // Backward-compatible `Engine` facade so older scripts using `Engine.Send(...)` still work.
  const EngineFacade = {
    Receive,
    Send,
    Respond,
    Forward,
    Emit,
    Sleep,
    Log,
    SetView,
    Import,
    Targets,
    TargetInfo,
  };

  // Obtain the AsyncFunction constructor to run user code with top-level `await`.
  const AsyncFunction = Object.getPrototypeOf(async function () {})
    .constructor as new (...args: string[]) => (
    ...values: unknown[]
  ) => Promise<void>;

  // Parameter names and argument values are kept in a single paired list so
  // they can never go out of sync (fixing the legacy argument-count bug).
  const bindings: Array<[string, unknown]> = [
    ["Receive", Receive],
    ["Send", Send],
    ["Respond", Respond],
    ["Forward", Forward],
    ["Emit", Emit],
    ["Sleep", Sleep],
    ["Log", Log],
    ["SetView", SetView],
    ["Import", Import],
    ["Targets", Targets],
    ["TargetInfo", TargetInfo],
    ["config", component.config],
    ["self", componentSelf],
    ["LogLevel", LogLevel],
    ["Engine", EngineFacade],
  ];

  const paramNames = bindings.map(([name]) => name);
  const paramValues = bindings.map(([, value]) => value);

  try {
    const fn = new AsyncFunction(...paramNames, component.code);
    await fn(...paramValues);
  } catch (err: unknown) {
    post({ kind: "log", level: LogLevel.Error, data: formatError(err) });
  } finally {
    post({ kind: "done" });
  }
}
