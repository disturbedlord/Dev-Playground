/**
 * @file EventBus.ts
 * @description Lightweight publish/subscribe bus used by SimulationEngine
 * to push live updates (logs, node stats, edge hop animations, run status)
 * to React UI components without coupling the engine to React state.
 *
 * Unlike the previous engine's `startsWith` matching (which could accidentally
 * deliver `c10` events to `c1` listeners), this bus uses exact topic matching
 * and supports multiple independent subscribers per topic.
 */

type Listener<T = unknown> = (payload: T) => void;

/**
 * Exact-match pub/sub event bus.
 *
 * Standard topics used across the simulator:
 * - `"log"` -> `LogEntry`
 * - `"status"` -> `boolean` (true when simulation is running)
 * - `"node:<id>"` -> `NodeStatsEvent`
 * - `"edge:<source>-><target>"` -> `EdgeHopEvent`
 */
export class EventBus {
  private listeners: Map<string, Set<Listener>> = new Map();

  /**
   * Subscribe to a topic. Returns an unsubscribe function that should be
   * called on component unmount to prevent listener leaks.
   */
  on<T = unknown>(topic: string, listener: Listener<T>): () => void {
    let set = this.listeners.get(topic);
    if (!set) {
      set = new Set();
      this.listeners.set(topic, set);
    }
    const typedListener = listener as Listener;
    set.add(typedListener);

    return () => {
      set?.delete(typedListener);
      // Clean up empty sets so the map doesn't accumulate stale topic keys.
      if (set && set.size === 0) {
        this.listeners.delete(topic);
      }
    };
  }

  /**
   * Emit a payload to every listener registered for the exact `topic`.
   */
  emit<T = unknown>(topic: string, payload: T): void {
    const set = this.listeners.get(topic);
    if (!set) return;
    // Iterate over a snapshot in case a listener unsubscribes during emit.
    for (const listener of [...set]) {
      listener(payload);
    }
  }
}
