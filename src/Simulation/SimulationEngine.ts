/**
 * @file SimulationEngine.ts
 * @description Central coordinator for running a system design simulation.
 *
 * The engine is intentionally stateless during Design mode: when the user
 * clicks Run, `load(doc)` rebuilds the adjacency graph, edge chaos settings,
 * and spawns a fresh ComponentRunner (Web Worker) for every node in the
 * DesignDoc. During simulation, the engine:
 * - Validates edges and applies live edge latency / packet drop chaos.
 * - Supports live `killNode(id)` and `reviveNode(id)` chaos toggles, with
 *   fast-fail ("Connection refused") for messages sent to killed nodes.
 * - Animates hops along edges and delivers messages after the hop delay.
 */

import type { DesignDoc } from "../Types/design";
import {
  LogLevel,
  type EdgeHopEvent,
  type LogEntry,
  type NodeStatsEvent,
  type SimControlEvent,
  type SimMessage,
  type TargetInfo,
  type TraceRecord,
} from "../Types/protocol";
import { uid } from "../utils/uid";
import { ComponentRunner } from "./ComponentRunner";
import { EventBus } from "./EventBus";

/**
 * Base visual travel time (in milliseconds) for a single message hop along an edge.
 * Any edge-level `extraLatencyMs` is added on top of this base duration.
 */
export const HOP_MS = 400;

/** Live chaos parameters stored per directed edge (`source->target`). */
export type EdgeChaos = {
  extraLatencyMs: number;
  jitterMs: number;
  dropRate: number;
};

type NodeBlueprint = {
  id: string;
  label: string;
  code: string;
  config: Record<string, number | string | boolean>;
  targets: string[];
  targetInfo: TargetInfo[];
  neighbors: string[];
};

/** A scheduled delivery or hop animation that can be paused, resumed, or dropped. */
type PausableTask = {
  id: string;
  traceId?: string;
  remainingMs: number;
  startedAt: number;
  timer: ReturnType<typeof setTimeout> | null;
  fn: () => void;
};

/**
 * Derive a short, human-readable pill label from a SimMessage payload
 * (e.g. "GET key-1", "SHORTEN", "429", "HIT", "200 OK").
 */
function formatPacketLabel(msg: SimMessage): string {
  if (msg.error) return "ERR";
  const p = msg.payload as Record<string, unknown> | null | undefined;
  if (p && typeof p === "object") {
    if (msg.isReply) {
      if (p.status === 429) return "429";
      if (p.status === 503) return "503";
      if (p.status === 404) return "404";
      if (typeof p.cache === "string") return p.cache;
      if (typeof p.cdn === "string") return `CDN ${p.cdn}`;
      if (typeof p.shortUrl === "string") return "SHORT URL";
      if (p.queued) return `Q:${String(p.depth ?? "")}`;
      if (p.published) return `FANOUT:${String(p.fanout ?? "")}`;
      return "200 OK";
    }
    if (typeof p.op === "string") {
      if (typeof p.path === "string") return p.path;
      if (typeof p.key === "string") return `${p.op} ${p.key}`;
      return p.op;
    }
    if (typeof p.path === "string") return p.path;
  }
  return msg.isReply ? "REPLY" : "REQ";
}

/**
 * Coordinates component workers, validates edge routing, applies live chaos
 * (node kill/revive, edge latency/drop), and emits UI events over its EventBus.
 */
export class SimulationEngine {
  /** Pub/sub bus consumed by Flow (logs), ComponentNode (badges), and MessageEdge (dots). */
  readonly bus = new EventBus();

  private runners: Map<string, ComponentRunner> = new Map();
  private blueprints: Map<string, NodeBlueprint> = new Map();
  private adjacency: Map<string, string[]> = new Map();
  /** Undirected adjacency (both directions of every drawn edge) for bidirectional Send/Emit. */
  private neighbors: Map<string, Set<string>> = new Map();
  private edgeChaos: Map<string, EdgeChaos> = new Map();
  private baselineEdgeChaos: Map<string, EdgeChaos> = new Map();
  private deadNodes: Set<string> = new Set();
  /** Set of Display node IDs (run in sandboxed iframes, no Web Worker spawned). */
  private displayNodes: Set<string> = new Set();
  /** Target metadata per Display node so Display's Targets()/TargetInfo() stay synced. */
  private displayTargetInfo: Map<string, TargetInfo[]> = new Map();
  /** Undirected neighbor metadata per Display node as fallback when edges are drawn into Display. */
  private displayNeighborInfo: Map<string, TargetInfo[]> = new Map();
  private tasks: Map<string, PausableTask> = new Map();
  private traces: Map<string, TraceRecord> = new Map();
  private running = false;
  private paused = false;
  private speed = 1;

  /**
   * Rebuild the simulation runtime from a DesignDoc snapshot.
   * Stops any existing run, builds the directed adjacency list + target metadata,
   * loads initial edge chaos settings, and spawns one ComponentRunner per node.
   */
  load(doc: DesignDoc): void {
    this.stop();

    this.adjacency.clear();
    this.neighbors.clear();
    this.edgeChaos.clear();
    this.baselineEdgeChaos.clear();
    this.blueprints.clear();
    this.deadNodes.clear();
    this.displayNodes.clear();
    this.displayTargetInfo.clear();
    this.displayNeighborInfo.clear();

    const labelById = new Map<string, string>();
    const targetInfoBySource = new Map<string, TargetInfo[]>();
    const neighborInfoByNode = new Map<string, TargetInfo[]>();

    for (const node of doc.nodes) {
      this.adjacency.set(node.id, []);
      this.neighbors.set(node.id, new Set());
      targetInfoBySource.set(node.id, []);
      neighborInfoByNode.set(node.id, []);
      labelById.set(node.id, node.data.label);
      if (node.data.templateId === "display") {
        this.displayNodes.add(node.id);
      }
    }

    for (const edge of doc.edges) {
      const edgeLabel = edge.data?.label?.trim() ?? "";
      const list = this.adjacency.get(edge.source);
      if (list && !list.includes(edge.target)) {
        list.push(edge.target);
        targetInfoBySource.get(edge.source)?.push({
          id: edge.target,
          label: labelById.get(edge.target) ?? edge.target,
          edgeLabel,
        });
      }
      // Register both directions so B -> A works over a single A -> B link.
      if (!this.neighbors.get(edge.source)?.has(edge.target)) {
        this.neighbors.get(edge.source)?.add(edge.target);
        neighborInfoByNode.get(edge.source)?.push({
          id: edge.target,
          label: labelById.get(edge.target) ?? edge.target,
          edgeLabel,
        });
      }
      if (!this.neighbors.get(edge.target)?.has(edge.source)) {
        this.neighbors.get(edge.target)?.add(edge.source);
        neighborInfoByNode.get(edge.target)?.push({
          id: edge.source,
          label: labelById.get(edge.source) ?? edge.source,
          edgeLabel,
        });
      }

      // Initialize per-edge chaos settings from the DesignDoc (and save baseline for Heal All).
      const initialChaos: EdgeChaos = {
        extraLatencyMs: Math.max(0, Number(edge.data?.extraLatencyMs) || 0),
        jitterMs: Math.max(0, Number(edge.data?.jitterMs) || 0),
        dropRate: Math.min(100, Math.max(0, Number(edge.data?.dropRate) || 0)),
      };
      const key = `${edge.source}->${edge.target}`;
      this.edgeChaos.set(key, { ...initialChaos });
      this.baselineEdgeChaos.set(key, { ...initialChaos });
    }

    for (const displayId of this.displayNodes) {
      this.displayTargetInfo.set(
        displayId,
        [...(targetInfoBySource.get(displayId) ?? [])],
      );
      this.displayNeighborInfo.set(
        displayId,
        [...(neighborInfoByNode.get(displayId) ?? [])],
      );
    }

    // Store blueprints and spawn runners (skip Display nodes and visual-only Group/Text nodes).
    for (const node of doc.nodes) {
      if (
        node.data.templateId === "display" ||
        node.type === "groupNode" ||
        node.type === "textNode"
      ) {
        continue;
      }

      const blueprint: NodeBlueprint = {
        id: node.id,
        label: node.data.label,
        code: node.data.code,
        config: node.data.config ?? {},
        targets: [...(this.adjacency.get(node.id) ?? [])],
        targetInfo: [...(targetInfoBySource.get(node.id) ?? [])],
        neighbors: [...(this.neighbors.get(node.id) ?? [])],
      };
      this.blueprints.set(node.id, blueprint);
      this.spawnRunner(blueprint);
    }
  }

  /**
   * Start execution in every loaded component worker.
   */
  start(): void {
    this.running = true;
    this.bus.emit("status", true);
    this.emitControl();
    for (const runner of this.runners.values()) {
      runner.post({ kind: "start" });
    }
  }

  /**
   * Stop the simulation immediately: terminate all workers, cancel all
   * in-flight delivery timers, clear dead-node state, and reset every node badge.
   */
  stop(): void {
    this.running = false;
    this.paused = false;

    for (const task of this.tasks.values()) {
      if (task.timer) clearTimeout(task.timer);
    }
    this.tasks.clear();
    this.traces.clear();

    const nodeIds = new Set([...this.runners.keys(), ...this.deadNodes]);
    for (const runner of this.runners.values()) {
      runner.terminate();
    }
    this.runners.clear();
    this.deadNodes.clear();

    this.bus.emit("status", false);
    this.emitControl();
    for (const id of nodeIds) {
      const reset: NodeStatsEvent = {
        queue: 0,
        handled: 0,
        running: false,
        dead: false,
      };
      this.bus.emit(`node:${id}`, reset);
      this.bus.emit(`node-view:${id}`, null);
    }
  }

  /**
   * Pause or resume all in-flight packet deliveries and edge animations.
   */
  setPaused(nextPaused: boolean): void {
    if (!this.running || this.paused === nextPaused) return;
    this.paused = nextPaused;

    const now = Date.now();
    if (this.paused) {
      for (const task of this.tasks.values()) {
        if (task.timer) {
          clearTimeout(task.timer);
          task.timer = null;
        }
        task.remainingMs = Math.max(0, task.remainingMs - (now - task.startedAt));
      }
    } else {
      for (const task of this.tasks.values()) {
        task.startedAt = now;
        task.timer = setTimeout(() => {
          this.tasks.delete(task.id);
          task.fn();
        }, task.remainingMs);
      }
    }
    this.emitControl();
  }

  /**
   * Adjust hop travel speed multiplier (0.25x, 0.5x, 1x, 2x) and rescale
   * any currently in-flight delivery timers.
   */
  setSpeed(nextSpeed: number): void {
    const prevSpeed = this.speed;
    this.speed = Math.max(0.1, nextSpeed);
    if (prevSpeed !== this.speed) {
      const now = Date.now();
      for (const task of this.tasks.values()) {
        if (!this.paused && task.timer) {
          clearTimeout(task.timer);
          task.timer = null;
          task.remainingMs = Math.max(0, task.remainingMs - (now - task.startedAt));
        }
        task.remainingMs = Math.round((task.remainingMs * prevSpeed) / this.speed);
        if (!this.paused) {
          task.startedAt = now;
          task.timer = setTimeout(() => {
            this.tasks.delete(task.id);
            task.fn();
          }, task.remainingMs);
        }
      }
    }
    this.emitControl();
  }

  /** Return current pause/speed control state. */
  getControlState(): SimControlEvent {
    return { paused: this.paused, speed: this.speed };
  }

  /**
   * Drop an in-flight packet/trace mid-flight (called from PacketInspector).
   * Cancels pending deliveries for that trace and removes its pill from edges.
   */
  dropTrace(traceId: string): void {
    for (const [id, task] of this.tasks.entries()) {
      if (task.traceId === traceId) {
        if (task.timer) clearTimeout(task.timer);
        this.tasks.delete(id);
      }
    }

    const trace = this.traces.get(traceId);
    if (trace && trace.status === "in-flight") {
      trace.status = "dropped";
      this.bus.emit("trace", { ...trace, hops: [...trace.hops], path: [...trace.path] });
    }
    this.bus.emit("hop:drop", traceId);
    this.emitEngineLog(LogLevel.Warning, `Dropped in-flight packet (${trace?.label ?? traceId})`);
  }

  /**
   * Live chaos action: kill a running component node mid-simulation.
   * Terminates its Web Worker immediately; subsequent messages to this node
   * will fast-fail with "Connection refused".
   */
  killNode(id: string): void {
    if (!this.running || this.deadNodes.has(id)) return;
    const runner = this.runners.get(id);
    if (runner) {
      runner.terminate();
      this.runners.delete(id);
    }
    this.deadNodes.add(id);
    // Sync upstream neighbors so their Targets() / TargetInfo() immediately exclude this dead node.
    this.syncNeighborsOf(id);

    const bp = this.blueprints.get(id);
    this.emitEngineLog(
      LogLevel.Warning,
      `Chaos: Killed '${bp?.label ?? id}' (${id})`,
    );
    this.bus.emit<NodeStatsEvent>(`node:${id}`, {
      queue: 0,
      handled: 0,
      running: false,
      dead: true,
    });
  }

  /**
   * Live chaos action: revive a previously killed node mid-simulation.
   * Spawns a fresh Web Worker from its blueprint and starts it immediately.
   */
  reviveNode(id: string): void {
    if (!this.running || !this.deadNodes.has(id)) return;
    const bp = this.blueprints.get(id);
    if (!bp) return;

    this.deadNodes.delete(id);
    const runner = this.spawnRunner(bp);
    runner.post({ kind: "start" });
    // Sync upstream neighbors so their Targets() / TargetInfo() include this revived node again.
    this.syncNeighborsOf(id);

    this.emitEngineLog(
      LogLevel.Info,
      `Chaos: Revived '${bp.label}' (${id})`,
    );
  }

  /**
   * Chaos preset: kill a random currently alive worker node and return its label.
   */
  killRandomNode(): string | null {
    if (!this.running) return null;
    const aliveIds = [...this.runners.keys()].filter(
      (id) => !this.deadNodes.has(id),
    );
    if (aliveIds.length === 0) return null;
    const victimId = aliveIds[Math.floor(Math.random() * aliveIds.length)];
    const label = this.blueprints.get(victimId)?.label ?? victimId;
    this.killNode(victimId);
    return label;
  }

  /**
   * Chaos preset: apply a latency/jitter/drop profile across every edge live.
   */
  applyGlobalEdgeChaos(chaos: EdgeChaos, description: string): void {
    if (!this.running) return;
    for (const key of this.edgeChaos.keys()) {
      this.edgeChaos.set(key, { ...chaos });
    }
    this.emitEngineLog(LogLevel.Warning, `Chaos preset applied: ${description}`);
  }

  /**
   * Chaos preset: revive all dead nodes and restore all edges to their initial
   * DesignDoc latency/jitter/drop values.
   */
  healAllChaos(): void {
    if (!this.running) return;
    for (const deadId of [...this.deadNodes]) {
      this.reviveNode(deadId);
    }
    for (const [key, base] of this.baselineEdgeChaos.entries()) {
      this.edgeChaos.set(key, { ...base });
    }
    this.emitEngineLog(
      LogLevel.Info,
      "Chaos healed: all nodes revived & edges restored",
    );
  }

  /**
   * Live chaos action: update extra latency (ms) and packet drop (%) on an edge.
   */
  setEdgeChaos(source: string, target: string, chaos: Partial<EdgeChaos>): void {
    const key = `${source}->${target}`;
    const current = this.edgeChaos.get(key) ?? {
      extraLatencyMs: 0,
      jitterMs: 0,
      dropRate: 0,
    };
    this.edgeChaos.set(key, {
      extraLatencyMs:
        chaos.extraLatencyMs !== undefined
          ? Math.max(0, chaos.extraLatencyMs)
          : current.extraLatencyMs,
      jitterMs:
        chaos.jitterMs !== undefined
          ? Math.max(0, chaos.jitterMs)
          : current.jitterMs,
      dropRate:
        chaos.dropRate !== undefined
          ? Math.min(100, Math.max(0, chaos.dropRate))
          : current.dropRate,
    });
  }

  /**
   * Return currently alive downstream targets and metadata for a Display node.
   */
  getDisplayTargets(displayId: string): {
    targets: string[];
    targetInfo: TargetInfo[];
  } {
    const outgoing = (this.displayTargetInfo.get(displayId) ?? []).filter(
      (info) => !this.deadNodes.has(info.id),
    );
    // If no outgoing edges exist, fall back to incoming connected neighbors so
    // Display still sees its connected components regardless of drag direction.
    const liveInfo =
      outgoing.length > 0
        ? outgoing
        : (this.displayNeighborInfo.get(displayId) ?? []).filter(
            (info) => !this.deadNodes.has(info.id),
          );
    return {
      targets: liveInfo.map((info) => info.id),
      targetInfo: liveInfo.map((info) => ({ ...info })),
    };
  }

  /**
   * Send a message directly from a Display node's sandboxed iframe to a
   * connected downstream component (defaults to the first alive target).
   */
  sendFromDisplay(
    displayId: string,
    msgId: string,
    payload: unknown,
    to?: string,
  ): string | null {
    if (!this.running) return "Simulation is not running";
    const { targets } = this.getDisplayTargets(displayId);
    const aliveNeighbors = [...(this.neighbors.get(displayId) ?? [])].filter(
      (id) => !this.deadNodes.has(id),
    );
    const targetId = to ?? targets[0] ?? aliveNeighbors[0];
    if (!targetId) return "Display is not connected to any component";
    if (!aliveNeighbors.includes(targetId)) {
      return `Display is not connected to '${targetId}'`;
    }

    const msg: SimMessage = {
      id: msgId,
      from: displayId,
      to: targetId,
      origin: displayId,
      isReply: false,
      path: [displayId, targetId],
      payload,
    };
    this.route(msg);
    return null;
  }

  /**
   * Emit a log entry originating from a Display node's iframe script.
   */
  logFromDisplay(
    label: string,
    level: LogEntry["level"],
    data: unknown,
  ): void {
    // Only record Display logs while the simulation is actively running.
    if (!this.running) return;
    const entry: LogEntry = {
      id: uid(),
      level,
      from: label,
      time: new Date().toLocaleTimeString(),
      data,
    };
    this.bus.emit("log", entry);
  }

  /**
   * Route an outgoing message from a worker (or Display iframe) to its destination.
   *
   * - Non-reply messages must follow a drawn edge (`from -> to`).
   * - If the target node is killed, fast-fail immediately back to `msg.origin`
   *   with `"Connection refused"`.
   * - If the edge has a `dropRate`, packets may be silently dropped (triggering
   *   a real timeout on the caller's `Send()`).
   * - Replies travel back along `msg.path` (reversed), animating each hop.
   */
  route(msg: SimMessage): void {
    if (!this.running) return;

    // Fast-fail if the destination node has been killed mid-simulation.
    if (this.deadNodes.has(msg.to)) {
      if (!msg.isReply) {
        this.fastFail(msg, `Connection refused: ${msg.to} is dead`);
      }
      return;
    }

    const targetIsDisplay = this.displayNodes.has(msg.to);
    const targetRunner = this.runners.get(msg.to);
    if (!targetRunner && !targetIsDisplay) {
      this.emitEngineLog(
        LogLevel.Error,
        `Unknown target component '${msg.to}' from '${msg.from}'`,
      );
      return;
    }

    if (!msg.isReply) {
      const forwardTargets = this.adjacency.get(msg.from) ?? [];
      const isForwardEdge = forwardTargets.includes(msg.to);
      const isConnected = this.neighbors.get(msg.from)?.has(msg.to) ?? false;
      if (!isConnected) {
        this.emitEngineLog(
          LogLevel.Error,
          `${msg.from} is not connected to ${msg.to}`,
        );
        return;
      }

      const chaos =
        this.edgeChaos.get(`${msg.from}->${msg.to}`) ??
        this.edgeChaos.get(`${msg.to}->${msg.from}`);
      const dropRate = chaos?.dropRate ?? 0;
      if (dropRate > 0 && Math.random() * 100 < dropRate) {
        this.emitEngineLog(
          LogLevel.Warning,
          `Chaos: Dropped packet on edge ${msg.from} -> ${msg.to} (${dropRate}% drop)`,
        );
        return;
      }

      const traceId = msg.id;
      const pillLabel = formatPacketLabel(msg);
      this.recordTraceHop(traceId, msg, pillLabel, "in-flight");

      const jitter = chaos?.jitterMs
        ? Math.round((Math.random() * 2 - 1) * chaos.jitterMs)
        : 0;
      const hopDuration = Math.max(
        50,
        Math.round((HOP_MS + (chaos?.extraLatencyMs ?? 0) + jitter) / this.speed),
      );
      if (isForwardEdge) {
        this.emitEdgeHop(msg.from, msg.to, msg.id, traceId, pillLabel, false, hopDuration, false);
      } else {
        // Sending B -> A over an edge drawn A -> B: animate blue pill in reverse along A -> B.
        this.emitEdgeHop(msg.to, msg.from, msg.id, traceId, pillLabel, false, hopDuration, true);
      }

      this.schedule(
        () => {
          if (!this.running || this.deadNodes.has(msg.to)) {
            if (this.running && this.deadNodes.has(msg.to)) {
              this.fastFail(msg, `Connection refused: ${msg.to} is dead`);
            }
            return;
          }
          if (targetIsDisplay) {
            this.bus.emit(`display:${msg.to}`, msg);
          } else {
            this.runners.get(msg.to)?.post({ kind: "deliver", msg });
          }
        },
        hopDuration,
        traceId,
      );
      return;
    }

    // Reply path: animate each consecutive pair (a, b) in msg.path sequentially.
    const traceId = msg.replyTo ?? msg.id;
    const pillLabel = formatPacketLabel(msg);
    this.recordTraceHop(traceId, msg, pillLabel, "in-flight");

    const path = msg.path.length >= 2 ? msg.path : [msg.from, msg.to];
    let totalDelay = 0;

    for (let i = 0; i < path.length - 1; i++) {
      const a = path[i];
      const b = path[i + 1];
      const hopDuration = Math.round((HOP_MS + this.getReplyExtraLatency(a, b)) / this.speed);
      const startAt = totalDelay;
      totalDelay += hopDuration;

      if (startAt === 0) {
        this.emitReplyHop(a, b, msg.id, traceId, pillLabel, hopDuration);
      } else {
        this.schedule(
          () => {
            if (!this.running) return;
            this.emitReplyHop(a, b, msg.id, traceId, pillLabel, hopDuration);
          },
          startAt,
          traceId,
        );
      }
    }

    this.schedule(
      () => {
        if (!this.running || this.deadNodes.has(msg.to)) return;
        this.markTraceStatus(traceId, msg.error ? "failed" : "completed");
        if (this.displayNodes.has(msg.to)) {
          this.bus.emit(`display:${msg.to}`, msg);
        } else {
          this.runners.get(msg.to)?.post({ kind: "deliver", msg });
        }
      },
      totalDelay,
      traceId,
    );
  }

  /**
   * Immediately deliver an error reply to the original caller so `Send()`
   * rejects without waiting for the 5-second timeout.
   */
  private fastFail(originalMsg: SimMessage, errorMessage: string): void {
    const originIsDisplay = this.displayNodes.has(originalMsg.origin);
    const originRunner = this.runners.get(originalMsg.origin);
    if ((!originRunner && !originIsDisplay) || this.deadNodes.has(originalMsg.origin)) return;

    const errorReply: SimMessage = {
      id: uid(),
      replyTo: originalMsg.id,
      isReply: true,
      from: originalMsg.to,
      to: originalMsg.origin,
      origin: originalMsg.to,
      path: [originalMsg.to, originalMsg.origin],
      payload: null,
      error: errorMessage,
    };

    // Short delay (50ms) so the rejection feels asynchronous like a real TCP RST.
    this.schedule(() => {
      if (!this.running || this.deadNodes.has(originalMsg.origin)) return;
      if (originIsDisplay) {
        this.bus.emit(`display:${originalMsg.origin}`, errorReply);
      } else {
        this.runners.get(originalMsg.origin)?.post({
          kind: "deliver",
          msg: errorReply,
        });
      }
    }, 50);
  }

  private spawnRunner(bp: NodeBlueprint): ComponentRunner {
    const runner = new ComponentRunner(bp.id, bp.label, this.bus, {
      onSend: (msg) => this.route(msg),
    });
    this.runners.set(bp.id, runner);

    const live = this.getLiveTargets(bp);
    runner.post({
      kind: "init",
      component: {
        id: bp.id,
        label: bp.label,
        code: bp.code,
        config: bp.config,
      },
      targets: live.targets,
      targetInfo: live.targetInfo,
      neighbors: live.neighbors,
    });
    runner.post({ kind: "control", paused: this.paused, speed: this.speed });

    return runner;
  }

  /**
   * Filter a node's downstream targets and undirected neighbors to only those currently alive.
   */
  private getLiveTargets(bp: NodeBlueprint): {
    targets: string[];
    targetInfo: TargetInfo[];
    neighbors: string[];
  } {
    return {
      targets: bp.targets.filter((t) => !this.deadNodes.has(t)),
      targetInfo: bp.targetInfo.filter((info) => !this.deadNodes.has(info.id)),
      neighbors: bp.neighbors.filter((n) => !this.deadNodes.has(n)),
    };
  }

  /**
   * Push updated live `targets`, `targetInfo`, and `neighbors` to every running
   * component connected to `changedNodeId`.
   */
  private syncNeighborsOf(changedNodeId: string): void {
    for (const [id, bp] of this.blueprints.entries()) {
      if (!bp.neighbors.includes(changedNodeId)) continue;
      const runner = this.runners.get(id);
      if (!runner) continue;
      const live = this.getLiveTargets(bp);
      runner.post({
        kind: "targets",
        targets: live.targets,
        targetInfo: live.targetInfo,
        neighbors: live.neighbors,
      });
    }
    // Also sync any Display nodes connected to `changedNodeId`.
    for (const displayId of this.displayNodes) {
      const live = this.getDisplayTargets(displayId);
      this.bus.emit(`display-targets:${displayId}`, live);
    }
  }

  private getReplyExtraLatency(a: string, b: string): number {
    const direct = this.edgeChaos.get(`${a}->${b}`);
    if (direct) return direct.extraLatencyMs;
    const reverse = this.edgeChaos.get(`${b}->${a}`);
    return reverse?.extraLatencyMs ?? 0;
  }

  private emitReplyHop(
    a: string,
    b: string,
    msgId: string,
    traceId: string,
    label: string,
    durationMs: number,
  ): void {
    const forwardTargets = this.adjacency.get(a) ?? [];
    if (forwardTargets.includes(b)) {
      this.emitEdgeHop(a, b, msgId, traceId, label, false, durationMs);
    } else {
      this.emitEdgeHop(b, a, msgId, traceId, label, true, durationMs);
    }
  }

  private emitEdgeHop(
    source: string,
    target: string,
    msgId: string,
    traceId: string,
    label: string,
    isReply: boolean,
    durationMs: number,
    reverse?: boolean,
  ): void {
    const hop: EdgeHopEvent = {
      hopId: uid(),
      traceId,
      msgId,
      label,
      isReply,
      reverse: reverse ?? isReply,
      durationMs,
    };
    this.bus.emit(`edge:${source}->${target}`, hop);
  }

  private recordTraceHop(
    traceId: string,
    msg: SimMessage,
    label: string,
    status: TraceRecord["status"],
  ): void {
    let trace = this.traces.get(traceId);
    if (!trace) {
      trace = {
        traceId,
        origin: msg.origin,
        label,
        status,
        startedAt: new Date().toLocaleTimeString(),
        hops: [],
        path: [msg.from, msg.to],
        latestPayload: msg.payload,
      };
      this.traces.set(traceId, trace);
    } else {
      trace.status = status;
      trace.latestPayload = msg.payload;
      if (!msg.isReply && !trace.path.includes(msg.to)) {
        trace.path.push(msg.to);
      }
    }

    trace.hops.push({
      from: msg.from,
      to: msg.to,
      isReply: msg.isReply,
      time: new Date().toLocaleTimeString(),
      label,
      payload: msg.payload,
    });

    this.bus.emit("trace", {
      ...trace,
      hops: [...trace.hops],
      path: [...trace.path],
    });
  }

  private markTraceStatus(
    traceId: string,
    status: TraceRecord["status"],
  ): void {
    const trace = this.traces.get(traceId);
    if (!trace) return;
    trace.status = status;
    this.bus.emit("trace", {
      ...trace,
      hops: [...trace.hops],
      path: [...trace.path],
    });
  }

  private emitControl(): void {
    const ctrl: SimControlEvent = {
      paused: this.paused,
      speed: this.speed,
    };
    this.bus.emit<SimControlEvent>("control", ctrl);
    for (const runner of this.runners.values()) {
      runner.post({ kind: "control", paused: ctrl.paused, speed: ctrl.speed });
    }
  }

  private schedule(fn: () => void, ms: number, traceId?: string): void {
    const id = uid();
    const task: PausableTask = {
      id,
      traceId,
      remainingMs: ms,
      startedAt: Date.now(),
      timer: null,
      fn,
    };
    this.tasks.set(id, task);

    if (!this.paused) {
      task.timer = setTimeout(() => {
        this.tasks.delete(id);
        fn();
      }, ms);
    }
  }

  private emitEngineLog(level: LogEntry["level"], message: string): void {
    const entry: LogEntry = {
      id: uid(),
      level,
      from: "Engine",
      time: new Date().toLocaleTimeString(),
      data: message,
    };
    this.bus.emit("log", entry);
  }
}
