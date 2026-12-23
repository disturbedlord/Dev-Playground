# System Sketch Simulator

A quick, scriptable canvas for sketching backend system designs (e.g., during interviews or architecture brainstorming). Drop predefined components like a Load Balancer, Server, Cache, Database, or Rate Limiter onto the canvas, connect them with arrows, tweak their config or simple JS loops, and click **Run** to watch requests flow through the system in real time.

This does not replace real infrastructure—it is a fast way to visualize how simple component logic behaves under load (queues building up, round-robin distribution, cache hits/misses, rate limiting).

## Running Locally

```bash
npm install
npm run dev
```

Build and lint:

```bash
npm run build
npm run lint
```

## Component Scripting API Cheat Sheet

Each component runs in its own Web Worker as a simple async loop:

```js
const msg = await Receive();          // { id, from, origin, payload }
const res = await Send(to, payload);  // awaits reply (5s default timeout)
Respond(msg, payload);                // replies to msg.origin along reversed path
Forward(msg, to);                     // forwards without waiting (LB / proxy)
Emit(to, payload);                    // fire-and-forget (queues)
await Sleep(ms);                      // pause this loop
Log(data, LogLevel.Info);             // Info | Warning | Error
Targets();                            // connected downstream component IDs
config;                               // values from the Config tab
state;                                // per-run scratchpad object
self;                                 // { id, label }
```

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for the full architecture and message lifecycle.

## TODO

- [x] Workable canvas with code editor, config panel, and live message visualization
- [x] Built-in component template library + local "Save as template"
- [ ] Backend persistence & shareable links
- [ ] Community plugin / template marketplace
