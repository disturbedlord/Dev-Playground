# System Sketch Simulator — Architecture

This document explains how the UI, state layer, simulation engine, and Web Workers fit together.

## High-Level Data Flow

```mermaid
flowchart LR
  UI["React Flow UI (Flow, ComponentNode, MessageEdge)"]
  Reducer["designReducer (DesignDoc: nodes + edges)"]
  Store["designStore (localStorage: design.v2)"]
  Engine["SimulationEngine + EventBus"]
  Runner["ComponentRunner (1 per node)"]
  Worker["ComponentWorker (Web Worker)"]

  UI -- "dispatch(action)" --> Reducer
  Reducer -- "autosave (1s debounce)" --> Store
  UI -- "Run: Engine.load(doc) + start()" --> Engine
  Engine -- "init / start / deliver" --> Runner
  Runner -- "postMessage(ToWorker)" --> Worker
  Worker -- "postMessage(FromWorker)" --> Runner
  Runner -- "onSend -> route()" --> Engine
  Engine -- "EventBus (log, node:<id>, edge:a->b)" --> UI
```

## Single Source of Truth

During **Design** mode, `designReducer` in `src/Components/Flow.tsx` holds the entire `DesignDoc` (`nodes`, `edges`, each node's `code`, `config`, and `configSchema`). It is persisted under a single localStorage key (`design.v2`). `SimulationEngine` is not mutated during editing; when you click **Run**, `Engine.load(doc)` rebuilds the adjacency graph and spawns fresh Web Workers from the current `DesignDoc`.

## Message Lifecycle (`Send`, `Forward`, `Respond`)

1. **Send(`to`, `payload`)**:
   - The worker verifies `to` is in `Targets()` (connected by a drawn edge).
   - It creates a `SimMessage` with `id`, `origin = self.id`, `path = [self.id, to]`, `isReply = false`, and stores a pending Promise keyed by `id`.
   - `SimulationEngine.route()` verifies the edge, emits `edge:<from>-><to>` (blue dot, `HOP_MS = 400ms`), and delivers the message to `to` after `HOP_MS`.
2. **Forward(`msg`, `to`)** (used by Load Balancer, Rate Limiter):
   - Preserves `msg.id` and `msg.origin`, appends `to` to `msg.path`, and sends the message onward without blocking the forwarder.
3. **Respond(`msg`, `payload`)**:
   - Creates a reply with `isReply = true`, `replyTo = msg.id`, `to = msg.origin`, and `path = [...msg.path].reverse()`.
   - `SimulationEngine.route()` animates each hop sequentially in reverse (green dots on forward edges via `keyPoints="1;0"`) and delivers the reply to `msg.origin` after `hops * HOP_MS`.
   - The origin worker resolves the pending `Send()` promise immediately (no polling).

## Component Scripting API

Every component runs inside an `AsyncFunction` in its own Web Worker with these globals:

| API | Description |
|---|---|
| `await Receive()` | Wait for the next incoming `SimMessage` (`{ id, from, origin, payload }`). |
| `await Send(to, payload, { timeoutMs = 5000 })` | Send along a connected edge and await the reply. |
| `Respond(msg, payload)` | Send a reply back to `msg.origin` along the reversed path. |
| `Forward(msg, to)` | Pass `msg` to a connected downstream node without waiting. |
| `Emit(to, payload)` | Fire-and-forget send (no reply expected; used by queues). |
| `await Sleep(ms)` | Pause the current async loop for `ms` milliseconds. |
| `Log(data, level = LogLevel.Info)` | Append an entry to the Log Viewer (`Info`, `Warning`, `Error`). |
| `Targets()` | Return an array of connected downstream component IDs. |
| `config` | Object of parameter values from the node's Config tab. |
| `state` | Mutable scratchpad object for this simulation run (e.g. `state.data = new Map()`). |
| `self` | `{ id, label }` of the current component. |

## Standard Payload Convention

Built-in templates (Client, Server, Cache, Database, CDN) interoperate using a simple JSON payload shape:

```js
{ op: "GET", key: "key-3" }
{ op: "SET", key: "key-3", value: "v-12" }
```

## How to Add a Built-in Template

1. Create a new file in `src/Library/templates/<name>.ts` exporting a `Template` object (`id`, `name`, `description`, `icon`, `color`, `configSchema`, `code`, `builtIn: true`).
2. Import and add it to `builtInTemplates` in `src/Library/index.ts`.
3. Optionally add its icon to `ICON_MAP` in `src/Library/userTemplates.ts` so user-saved copies keep the same icon.
