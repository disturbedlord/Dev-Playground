/**
 * @file protocol.ts
 * @description Typed message protocol between the main-thread SimulationEngine
 * and each component's Web Worker, plus shared simulation event types.
 *
 * Keeping all worker/main-thread message shapes in one discriminated union
 * prevents silent mismatches between postMessage callers and onmessage handlers.
 */

/**
 * Severity levels supported by `Log(data, level)` in component scripts
 * and rendered with distinct badge colors in LogViewer.
 */
export const LogLevel = {
  Info: "Info",
  Warning: "Warning",
  Error: "Error",
} as const;

/** Union of valid log level string values. */
export type LogLevelType = (typeof LogLevel)[keyof typeof LogLevel];

/**
 * Metadata about a connected downstream component, returned by `TargetInfo()`.
 */
export type TargetInfo = {
  /** Target component ID (e.g. "c3"). */
  id: string;
  /** Display label of the target component (e.g. "Server / API 3"). */
  label: string;
  /** Optional label written on the connecting edge (e.g. "/users", "shard-0"). */
  edgeLabel: string;
};

/**
 * A single message passed between components during simulation.
 *
 * - `origin` tracks who originally called `Send()`, even after intermediate
 *   components call `Forward()`, so `Respond()` always knows where to send the reply.
 * - `path` records every component ID visited in order; replies reverse `path`
 *   to animate dots back along the exact route the request took.
 */
export type SimMessage = {
  /** Unique message identifier (UUID). */
  id: string;
  /** Component ID that sent or forwarded this hop. */
  from: string;
  /** Immediate next-hop component ID (or original sender for replies). */
  to: string;
  /** Component ID that initiated the original request. */
  origin: string;
  /** True when this message is a response created via `Respond()` or a fast-fail error. */
  isReply: boolean;
  /** For replies, the `id` of the original request whose `Send()` promise should resolve/reject. */
  replyTo?: string;
  /** Ordered list of component IDs traversed by this message. */
  path: string[];
  /** Arbitrary user payload (typically `{ op: "GET" | "SET", key, value? }`). */
  payload: unknown;
  /** If set on a reply, causes the caller's `Send()` promise to reject with this error message. */
  error?: string;
};

/**
 * Messages sent from the main thread (ComponentRunner) into a Web Worker.
 */
export type ToWorker =
  | {
      kind: "init";
      component: {
        id: string;
        label: string;
        code: string;
        config: Record<string, number | string | boolean>;
      };
      /** Connected downstream component IDs returned by `Targets()`. */
      targets: string[];
      /** Rich metadata for each connected downstream component returned by `TargetInfo()`. */
      targetInfo: TargetInfo[];
      /** All connected peer IDs (in either edge direction) allowed for Send/Emit/Forward. */
      neighbors: string[];
    }
  | {
      kind: "start";
    }
  | {
      kind: "deliver";
      msg: SimMessage;
    }
  | {
      /** Live topology update pushed when a downstream neighbor is killed or revived. */
      kind: "targets";
      targets: string[];
      targetInfo: TargetInfo[];
      neighbors: string[];
    }
  | {
      /** Live speed/pause update so worker Send() timeouts scale and pause accurately. */
      kind: "control";
      paused: boolean;
      speed: number;
    };

/**
 * Normalized live data payload sent by a worker via `SetView(data)` and
 * rendered inside a ComponentNode's toggleable data drawer.
 */
export type NodeViewData =
  | { kind: "text"; text: string }
  | { kind: "kv"; rows: Array<{ key: string; value: string }> }
  | { kind: "list"; items: string[] };

/**
 * Messages sent from a Web Worker back to the main thread (ComponentRunner).
 */
export type FromWorker =
  | {
      kind: "send";
      msg: SimMessage;
    }
  | {
      kind: "log";
      level: LogLevelType;
      data: unknown;
    }
  | {
      kind: "error";
      message: string;
    }
  | {
      kind: "stats";
      queue: number;
      handled: number;
    }
  | {
      kind: "view";
      data: NodeViewData | null;
    }
  | {
      kind: "done";
    };

/**
 * Formatted log entry emitted on the EventBus `"log"` topic and displayed in LogViewer.
 */
export type LogEntry = {
  /** Unique ID for React list keys. */
  id: string;
  level: LogLevelType;
  /** Display label of the component (or "Engine") that produced the log. */
  from: string;
  /** Formatted local timestamp string. */
  time: string;
  /** Arbitrary message string or object logged by the component. */
  data: unknown;
};

/**
 * Live status snapshot emitted on the EventBus `"node:<id>"` topic
 * so ComponentNode can render its queue depth, handled count, running state,
 * and DEAD chaos badge.
 */
export type NodeStatsEvent = {
  queue: number;
  handled: number;
  running: boolean;
  /** True when the user has killed this node mid-simulation. */
  dead?: boolean;
};

/**
 * Hop animation event emitted on the EventBus `"edge:<source>-><target>"` topic
 * so MessageEdge can animate a clickable pill badge traveling along the edge.
 */
export type EdgeHopEvent = {
  /** Unique ID for this specific hop. */
  hopId: string;
  /** Trace ID grouping the original request, any forwards, and its reply. */
  traceId: string;
  msgId: string;
  /** Short pill label shown on the moving badge (e.g. "GET key-1", "429", "HIT"). */
  label: string;
  /** True when the pill represents a reply (green color). */
  isReply: boolean;
  /** True when the pill should travel in reverse (target -> source) along the edge. */
  reverse?: boolean;
  /** Base duration of the hop animation in milliseconds (scaled by engine speed). */
  durationMs: number;
};

/**
 * Single hop recorded inside a `TraceRecord`.
 */
export type TraceHop = {
  from: string;
  to: string;
  isReply: boolean;
  time: string;
  label: string;
  payload: unknown;
};

/**
 * End-to-end record of a request and its reply, displayed in TraceDrawer and PacketInspector.
 */
export type TraceRecord = {
  traceId: string;
  origin: string;
  label: string;
  status: "in-flight" | "completed" | "dropped" | "failed";
  startedAt: string;
  hops: TraceHop[];
  /** Ordered list of component IDs traversed so far (used for edge path highlighting). */
  path: string[];
  latestPayload: unknown;
};

/**
 * Control state emitted on the EventBus `"control"` topic whenever
 * Pause/Resume or simulation speed changes.
 */
export type SimControlEvent = {
  paused: boolean;
  speed: number;
};
