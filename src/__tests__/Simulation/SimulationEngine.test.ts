/**
 * @file SimulationEngine.test.ts
 * @description Integration tests for SimulationEngine topology loading, Display
 * target resolution (outgoing + incoming fallback), chaos kill/revive, pause/speed
 * controls, and log gating.
 */

import { afterEach, describe, expect, it, vi } from "vitest";
import { createEdge, createNodeFromTemplate } from "../../Components/utils/nodeFactory";
import { getTemplate } from "../../Library";
import { SimulationEngine } from "../../Simulation/SimulationEngine";
import type { DesignDoc } from "../../Types/design";
import { LogLevel, type LogEntry, type SimControlEvent } from "../../Types/protocol";

// Mock ComponentRunner so SimulationEngine tests run cleanly in jsdom without real Web Workers.
vi.mock("../../Simulation/ComponentRunner", () => {
  class MockComponentRunner {
    readonly id: string;
    readonly label: string;
    post = vi.fn();
    terminate = vi.fn();
    constructor(id: string, label: string) {
      this.id = id;
      this.label = label;
    }
  }
  return { ComponentRunner: MockComponentRunner };
});

function buildSimpleDoc(reverseEdge = false): DesignDoc {
  const display = createNodeFromTemplate(getTemplate("display"), { x: 0, y: 0 }, []);
  const server = createNodeFromTemplate(
    getTemplate("server"),
    { x: 300, y: 0 },
    [display],
  );
  const edge = reverseEdge
    ? createEdge(server.id, display.id)
    : createEdge(display.id, server.id);
  return { version: 2, nodes: [display, server], edges: [edge] };
}

describe("SimulationEngine", () => {
  let engine: SimulationEngine;

  afterEach(() => {
    engine?.stop();
  });

  it("resolves Display targets for both outgoing edges and incoming-only fallback", () => {
    engine = new SimulationEngine();
    const docOutgoing = buildSimpleDoc(false);
    engine.load(docOutgoing);
    expect(engine.getDisplayTargets(docOutgoing.nodes[0].id).targets).toEqual([
      docOutgoing.nodes[1].id,
    ]);

    const docIncoming = buildSimpleDoc(true);
    engine.load(docIncoming);
    expect(engine.getDisplayTargets(docIncoming.nodes[0].id).targets).toEqual([
      docIncoming.nodes[1].id,
    ]);
  });

  it("gates sendFromDisplay and logFromDisplay on running state", () => {
    engine = new SimulationEngine();
    const doc = buildSimpleDoc(false);
    engine.load(doc);

    const logs: LogEntry[] = [];
    engine.bus.on<LogEntry>("log", (entry) => logs.push(entry));

    // Stopped: sends fail and Display logs are ignored.
    expect(
      engine.sendFromDisplay(doc.nodes[0].id, "m1", { ok: true }),
    ).toBe("Simulation is not running");
    engine.logFromDisplay("Display UI", LogLevel.Info, "ignored");
    expect(logs).toHaveLength(0);

    // Running: sends succeed and Display logs emit.
    engine.start();
    expect(
      engine.sendFromDisplay(doc.nodes[0].id, "m2", { ok: true }),
    ).toBeNull();
    engine.logFromDisplay("Display UI", LogLevel.Info, "visible");
    expect(logs).toHaveLength(1);
    expect(logs[0].data).toBe("visible");
  });

  it("updates live Display targets when a downstream node is killed and revived", () => {
    engine = new SimulationEngine();
    const doc = buildSimpleDoc(false);
    const [display, server] = doc.nodes;
    engine.load(doc);
    engine.start();

    expect(engine.getDisplayTargets(display.id).targets).toEqual([server.id]);
    engine.killNode(server.id);
    expect(engine.getDisplayTargets(display.id).targets).toEqual([]);

    engine.reviveNode(server.id);
    expect(engine.getDisplayTargets(display.id).targets).toEqual([server.id]);
  });

  it("emits control events on pause/resume and speed changes", () => {
    engine = new SimulationEngine();
    engine.load(buildSimpleDoc(false));
    engine.start();

    const controls: SimControlEvent[] = [];
    engine.bus.on<SimControlEvent>("control", (c) => controls.push(c));

    engine.setPaused(true);
    engine.setSpeed(2);

    expect(engine.getControlState()).toEqual({ paused: true, speed: 2 });
    expect(controls.at(-1)).toEqual({ paused: true, speed: 2 });
  });
});
