/**
 * @file EventBus.test.ts
 * @description Unit tests for the typed pub/sub EventBus used by SimulationEngine.
 */

import { describe, expect, it, vi } from "vitest";
import { EventBus } from "../../Simulation/EventBus";

describe("EventBus", () => {
  it("delivers emitted payloads to all subscribers on a topic", () => {
    const bus = new EventBus();
    const fn1 = vi.fn();
    const fn2 = vi.fn();

    bus.on<string>("log", fn1);
    bus.on<string>("log", fn2);
    bus.emit("log", "hello");

    expect(fn1).toHaveBeenCalledWith("hello");
    expect(fn2).toHaveBeenCalledWith("hello");
  });

  it("isolates topics so unrelated listeners are not called", () => {
    const bus = new EventBus();
    const logFn = vi.fn();
    const statusFn = vi.fn();

    bus.on("log", logFn);
    bus.on("status", statusFn);
    bus.emit("status", true);

    expect(statusFn).toHaveBeenCalledWith(true);
    expect(logFn).not.toHaveBeenCalled();
  });

  it("stops delivering events after unsubscribe is called", () => {
    const bus = new EventBus();
    const fn = vi.fn();

    const unsub = bus.on<number>("tick", fn);
    bus.emit("tick", 1);
    unsub();
    bus.emit("tick", 2);

    expect(fn).toHaveBeenCalledTimes(1);
    expect(fn).toHaveBeenCalledWith(1);
  });
});
