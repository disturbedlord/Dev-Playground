/**
 * @file Toolbar.tsx
 * @description Top-center floating toolbar for controlling simulation
 * lifecycle (Run / Stop), saving, clearing the canvas, and toggling Logs.
 */

import { Panel } from "@xyflow/react";
import { useState } from "react";
import { FaPause, FaPlay, FaRedo, FaRegSave } from "react-icons/fa";
import { FaRegCircleStop } from "react-icons/fa6";
import { GiCardDiscard } from "react-icons/gi";
import {
  MdAutoAwesomeMotion,
  MdMenuBook,
  MdRoute,
  MdViewTimeline,
} from "react-icons/md";
import { VscServerProcess } from "react-icons/vsc";
import { systemExamples, type SystemExample } from "../Library/examples";
import type { CanvasMode } from "../Types/design";

type ToolbarProps = {
  mode: CanvasMode;
  paused: boolean;
  speed: number;
  showLogs: boolean;
  showTraces: boolean;
  onToggleRun: () => void;
  onRestart: () => void;
  onTogglePause: () => void;
  onChangeSpeed: (speed: number) => void;
  onSave: () => void;
  onClear: () => void;
  onToggleLogs: () => void;
  onToggleTraces: () => void;
  onOpenApiDocs: () => void;
  onLoadExample: (example: SystemExample) => void;
};

const SPEED_OPTIONS = [0.25, 0.5, 1, 2];

/**
 * Floating top-center action bar rendered inside ReactFlow.
 */
export function Toolbar({
  mode,
  paused,
  speed,
  showLogs,
  showTraces,
  onToggleRun,
  onRestart,
  onTogglePause,
  onChangeSpeed,
  onSave,
  onClear,
  onToggleLogs,
  onToggleTraces,
  onOpenApiDocs,
  onLoadExample,
}: ToolbarProps) {
  const isDesign = mode === "Design";
  const [showExamples, setShowExamples] = useState(false);

  return (
    <Panel position="top-center" className="max-w-none!">
      <div className="flex flex-row items-center gap-2 whitespace-nowrap">
        {/* Run / Stop primary button */}
        <button
          type="button"
          onClick={onToggleRun}
          className={`${
            isDesign
              ? "bg-[#3CB371] hover:bg-[#339e62]"
              : "bg-[#BD3039] hover:bg-[#a32830]"
          } text-white px-4 py-2 rounded shadow cursor-pointer flex flex-row gap-2 items-center text-xs font-semibold transition-colors whitespace-nowrap shrink-0`}
        >
          {isDesign ? (
            <VscServerProcess size={16} />
          ) : (
            <FaRegCircleStop size={16} />
          )}
          <span>{isDesign ? "Run" : "Stop"} Simulation</span>
        </button>

        {/* Live Restart, Pause / Resume & Speed selector (visible during Simulate mode) */}
        {!isDesign && (
          <>
            <button
              type="button"
              title="Restart simulation (reset all workers, queues, and Display UIs)"
              onClick={onRestart}
              className="px-3 py-2 bg-white hover:bg-slate-100 rounded shadow cursor-pointer flex flex-row items-center gap-1.5 text-xs font-semibold text-slate-700 whitespace-nowrap shrink-0"
            >
              <FaRedo size={12} />
              <span>Restart</span>
            </button>

            <button
              type="button"
              title={paused ? "Resume packets" : "Pause packets"}
              onClick={onTogglePause}
              className={`px-3 py-2 rounded shadow cursor-pointer flex flex-row items-center gap-1.5 text-xs font-semibold whitespace-nowrap shrink-0 ${
                paused
                  ? "bg-amber-500 text-white hover:bg-amber-600"
                  : "bg-white text-slate-700 hover:bg-slate-100"
              }`}
            >
              {paused ? <FaPlay size={12} /> : <FaPause size={12} />}
              <span>{paused ? "Resume" : "Pause"}</span>
            </button>

            <div className="flex flex-row bg-white rounded shadow overflow-hidden border border-slate-200 shrink-0">
              {SPEED_OPTIONS.map((opt) => (
                <button
                  key={opt}
                  type="button"
                  onClick={() => onChangeSpeed(opt)}
                  className={`px-2.5 py-2 text-xs font-mono font-semibold cursor-pointer transition-colors whitespace-nowrap ${
                    speed === opt
                      ? "bg-blue-600 text-white"
                      : "text-slate-600 hover:bg-slate-100"
                  }`}
                >
                  {opt}x
                </button>
              ))}
            </div>
          </>
        )}

        {/* Toggle Request Traces drawer */}
        <button
          type="button"
          title="Toggle Request Traces"
          onClick={onToggleTraces}
          className={`px-3 py-2 rounded shadow cursor-pointer flex flex-row items-center gap-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
            showTraces
              ? "bg-amber-600 text-white"
              : "bg-white text-slate-700 hover:bg-slate-100"
          }`}
        >
          <MdRoute size={16} />
          <span>Traces</span>
        </button>

        {/* Manual Save button */}
        <button
          type="button"
          title="Save design"
          onClick={onSave}
          className="p-2.5 bg-white hover:bg-slate-100 rounded shadow cursor-pointer text-slate-700"
        >
          <FaRegSave size={16} />
        </button>

        {/* Clear canvas button (disabled during simulation) */}
        <button
          type="button"
          title="Clear canvas"
          disabled={!isDesign}
          onClick={onClear}
          className="p-2.5 bg-white hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed rounded shadow cursor-pointer text-slate-700"
        >
          <GiCardDiscard size={16} />
        </button>

        {/* Open Scripting API Docs modal (always available) */}
        <button
          type="button"
          title="Learn about component scripting APIs"
          onClick={onOpenApiDocs}
          className="px-3 py-2 bg-white hover:bg-slate-100 rounded shadow cursor-pointer flex flex-row items-center gap-1.5 text-sm font-semibold text-slate-700 whitespace-nowrap shrink-0"
        >
          <MdMenuBook size={16} className="text-blue-600" />
          <span>API Docs</span>
        </button>

        {/* Toggle Log Viewer */}
        <button
          type="button"
          title="Toggle Log Viewer"
          onClick={onToggleLogs}
          className={`px-3 py-2 rounded shadow cursor-pointer flex flex-row items-center gap-1.5 text-xs font-semibold transition-colors ${
            showLogs
              ? "bg-slate-800 text-white"
              : "bg-white text-slate-700 hover:bg-slate-100"
          }`}
        >
          <MdViewTimeline size={18} />
          <span>Logs</span>
        </button>

        {/* Load starter system design example */}
        <div className="relative">
          <button
            type="button"
            disabled={!isDesign}
            onClick={() => setShowExamples((prev) => !prev)}
            className="px-3 py-2 bg-white hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed rounded shadow cursor-pointer flex flex-row items-center gap-1.5 text-xs font-semibold text-slate-700"
          >
            <MdAutoAwesomeMotion size={16} />
            <span>Examples</span>
          </button>

          {showExamples && isDesign && (
            <div className="absolute right-0 mt-2 w-72 bg-white rounded-lg shadow-xl border border-slate-200 p-1.5 z-50 flex flex-col">
              {systemExamples.map((ex) => (
                <button
                  key={ex.id}
                  type="button"
                  onClick={() => {
                    setShowExamples(false);
                    onLoadExample(ex);
                  }}
                  className="w-full text-left px-2.5 py-2 rounded hover:bg-slate-100 cursor-pointer transition-colors"
                >
                  <div className="text-xs font-bold text-slate-800">
                    {ex.name}
                  </div>
                  <div className="text-[11px] text-slate-500 text-wrap">
                    {ex.description}
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </Panel>
  );
}
