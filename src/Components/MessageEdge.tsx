/**
 * @file MessageEdge.tsx
 * @description Custom React Flow edge that animates clickable floating pill
 * badges (e.g. "GET key-1", "SHORTEN", "429", "HIT") along the edge curve.
 *
 * Uses `requestAnimationFrame` + `SVGPathElement.getPointAtLength()` so pills:
 * - Render as crisp, clickable HTML badges via `EdgeLabelRenderer`.
 * - Freeze immediately in place when SimulationEngine is paused.
 * - Disappear immediately if dropped via `hop:drop`.
 * - Highlight the edge stroke when part of the currently inspected trace path.
 */

import {
  BaseEdge,
  EdgeLabelRenderer,
  getSimpleBezierPath,
  type EdgeProps,
} from "@xyflow/react";
import { memo, useEffect, useRef, useState } from "react";
import { useDesignContext } from "../Contexts/DesignContext";
import { getNetworkProfile } from "../Library/networkProfiles";
import { Engine } from "../Simulation/engineInstance";
import type { EdgeData } from "../Types/design";
import type { EdgeHopEvent, SimControlEvent } from "../Types/protocol";

type MovingPill = {
  hopId: string;
  traceId: string;
  label: string;
  isReply: boolean;
  reverse: boolean;
  durationMs: number;
  /** Normalized progress along the path [0..1]. */
  progress: number;
  x: number;
  y: number;
};

/**
 * Custom React Flow edge component with clickable traveling packet pills
 * and trace-path highlighting.
 */
function MessageEdge({
  id,
  source,
  target,
  sourceX,
  sourceY,
  sourcePosition,
  targetX,
  targetY,
  targetPosition,
  selected,
  data,
}: EdgeProps & { data?: EdgeData }) {
  const { selectTrace, highlightedEdges } = useDesignContext();
  const [edgePath, labelX, labelY] = getSimpleBezierPath({
    sourceX,
    sourceY,
    sourcePosition,
    targetX,
    targetY,
    targetPosition,
  });

  const hiddenPathRef = useRef<SVGPathElement | null>(null);
  const pillsRef = useRef<MovingPill[]>([]);
  const pausedRef = useRef<boolean>(Engine.getControlState().paused);
  const [pills, setPills] = useState<MovingPill[]>([]);

  const isHighlighted =
    highlightedEdges.has(`${source}->${target}`) ||
    highlightedEdges.has(`${target}->${source}`);

  const profile = getNetworkProfile(data?.networkProfile);
  const showProfileBadge = profile && profile.id !== "lan";
  const edgeStyle: React.CSSProperties | undefined = isHighlighted
    ? { stroke: "#F59E0B", strokeWidth: 3 }
    : selected
      ? { stroke: "#2563EB", strokeWidth: 2.5 }
      : showProfileBadge
        ? {
            stroke: profile.color,
            strokeDasharray: profile.strokeDasharray,
            strokeWidth: 1.75,
          }
        : undefined;

  useEffect(() => {
    let rafId = 0;
    let lastTime = performance.now();

    const step = (now: number) => {
      const dt = now - lastTime;
      lastTime = now;

      if (!pausedRef.current && pillsRef.current.length > 0) {
        const pathEl = hiddenPathRef.current;
        const totalLen = pathEl ? pathEl.getTotalLength() : 0;

        const nextPills: MovingPill[] = [];
        for (const p of pillsRef.current) {
          const nextProgress = p.progress + dt / Math.max(50, p.durationMs);
          if (nextProgress >= 1) continue;

          // Travel in reverse (1 -> 0) for replies or B -> A requests along an A -> B edge.
          const t = p.reverse ? 1 - nextProgress : nextProgress;
          const pt =
            pathEl && totalLen > 0
              ? pathEl.getPointAtLength(t * totalLen)
              : { x: labelX, y: labelY };

          nextPills.push({
            ...p,
            progress: nextProgress,
            x: pt.x,
            y: pt.y,
          });
        }
        pillsRef.current = nextPills;
        setPills(nextPills);
      }

      if (pillsRef.current.length > 0) {
        rafId = requestAnimationFrame(step);
      } else {
        rafId = 0;
      }
    };

    const ensureLoop = () => {
      if (!rafId) {
        lastTime = performance.now();
        rafId = requestAnimationFrame(step);
      }
    };

    const unsubHop = Engine.bus.on<EdgeHopEvent>(
      `edge:${source}->${target}`,
      (hop) => {
        const pathEl = hiddenPathRef.current;
        const totalLen = pathEl ? pathEl.getTotalLength() : 0;
        const reverse = hop.reverse ?? hop.isReply;
        const startT = reverse ? 1 : 0;
        const pt =
          pathEl && totalLen > 0
            ? pathEl.getPointAtLength(startT * totalLen)
            : { x: sourceX, y: sourceY };

        const pill: MovingPill = {
          hopId: hop.hopId,
          traceId: hop.traceId,
          label: hop.label,
          isReply: hop.isReply,
          reverse,
          durationMs: hop.durationMs,
          progress: 0,
          x: pt.x,
          y: pt.y,
        };
        pillsRef.current = [...pillsRef.current, pill];
        setPills(pillsRef.current);
        ensureLoop();
      },
    );

    const unsubControl = Engine.bus.on<SimControlEvent>("control", (ctrl) => {
      pausedRef.current = ctrl.paused;
      if (!ctrl.paused && pillsRef.current.length > 0) {
        ensureLoop();
      }
    });

    const unsubDrop = Engine.bus.on<string>("hop:drop", (droppedTraceId) => {
      pillsRef.current = pillsRef.current.filter(
        (p) => p.traceId !== droppedTraceId,
      );
      setPills(pillsRef.current);
    });

    const unsubStatus = Engine.bus.on<boolean>("status", (isRunning) => {
      if (!isRunning) {
        pillsRef.current = [];
        setPills([]);
      }
    });

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      unsubHop();
      unsubControl();
      unsubDrop();
      unsubStatus();
    };
  }, [source, target, sourceX, sourceY, labelX, labelY]);

  return (
    <>
      <BaseEdge
        id={id}
        path={edgePath}
        style={edgeStyle}
        interactionWidth={20}
      />

      {/* Hidden SVG path used solely to sample exact (x, y) coordinates along the curve */}
      <path
        ref={hiddenPathRef}
        d={edgePath}
        fill="none"
        stroke="none"
        pointerEvents="none"
      />

      <EdgeLabelRenderer>
        {/* Optional static edge label and/or network profile badge */}
        {(data?.label || showProfileBadge) && (
          <div
            style={{
              position: "absolute",
              transform: `translate(-50%, -50%) translate(${labelX}px,${labelY}px)`,
              pointerEvents: "none",
            }}
            className="flex flex-row items-center gap-1"
          >
            {data?.label && (
              <span className="bg-white/95 border border-slate-300 text-slate-700 text-[10px] font-mono font-semibold px-1.5 py-0.5 rounded shadow-xs">
                {data.label}
              </span>
            )}
            {showProfileBadge && (
              <span
                style={{ borderColor: profile.color, color: profile.color }}
                className="bg-white/95 border text-[10px] font-mono font-semibold px-1.5 py-0.5 rounded shadow-xs whitespace-nowrap"
              >
                {profile.label}
                {data?.extraLatencyMs ? ` · ${data.extraLatencyMs}ms` : ""}
              </span>
            )}
          </div>
        )}

        {/* Clickable traveling packet pill badges.
            Outer div owns the positional transform so hover:scale on the inner
            button never conflicts with the per-frame translate(x, y). */}
        {pills.map((pill) => (
          <div
            key={pill.hopId}
            style={{
              position: "absolute",
              transform: `translate(-50%, -50%) translate(${pill.x}px,${pill.y}px)`,
              pointerEvents: "all",
            }}
            className="nodrag nopan z-20"
          >
            <button
              type="button"
              title="Click to inspect packet & highlight path"
              onClick={(e) => {
                e.stopPropagation();
                selectTrace(pill.traceId);
              }}
              className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-bold text-white shadow-md border border-white/80 cursor-pointer hover:scale-110 transition-transform whitespace-nowrap ${
                pill.isReply ? "bg-emerald-500" : "bg-blue-600"
              }`}
            >
              {pill.label}
            </button>
          </div>
        ))}
      </EdgeLabelRenderer>
    </>
  );
}

export default memo(MessageEdge);
