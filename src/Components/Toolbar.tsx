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
  MdAutoFixHigh,
  MdGridOn,
  MdMenuBook,
  MdRedo,
  MdRoute,
  MdUndo,
  MdViewTimeline,
  MdWhatshot,
} from "react-icons/md";
import { VscServerProcess } from "react-icons/vsc";
import { systemExamples, type SystemExample } from "../Library/examples";
import { loadSavedCanvases } from "../Persistence/savedCanvases";
import type { CanvasMode } from "../Types/design";

type ToolbarProps = {
  mode: CanvasMode;
  paused: boolean;
  speed: number;
  canUndo: boolean;
  canRedo: boolean;
  snapToGrid: boolean;
  showLogs: boolean;
  showTraces: boolean;
  onToggleRun: () => void;
  onRestart: () => void;
  onTogglePause: () => void;
  onChangeSpeed: (speed: number) => void;
  onUndo: () => void;
  onRedo: () => void;
  onToggleSnapToGrid: () => void;
  onAutoLayout: () => void;
  onChaosRandomCrash: () => void;
  onChaosPartition: () => void;
  onChaosSlowMobile: () => void;
  onChaosHealAll: () => void;
  savedCanvasNames: string[];
  activeCanvasName: string;
  onSave: (name: string, mode: "replace" | "new") => void;
  onClear: () => void;
  onToggleLogs: () => void;
  onToggleTraces: () => void;
  onOpenApiDocs: () => void;
  onLoadExample: (example: SystemExample) => void;
};

const SPEED_OPTIONS = [0.25, 0.5, 1, 2, 3];

/**
 * Floating top-center action bar rendered inside ReactFlow.
 */
export function Toolbar({
  mode,
  paused,
  speed,
  canUndo,
  canRedo,
  snapToGrid,
  showLogs,
  showTraces,
  onToggleRun,
  onRestart,
  onTogglePause,
  onChangeSpeed,
  onUndo,
  onRedo,
  onToggleSnapToGrid,
  onAutoLayout,
  onChaosRandomCrash,
  onChaosPartition,
  onChaosSlowMobile,
  onChaosHealAll,
  savedCanvasNames = [],
  activeCanvasName = "",
  onSave,
  onClear,
  onToggleLogs,
  onToggleTraces,
  onOpenApiDocs,
  onLoadExample,
}: ToolbarProps) {
  const isDesign = mode === "Design";
  const [showExamples, setShowExamples] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const [showSavePopover, setShowSavePopover] = useState(false);
  const [showChaosMenu, setShowChaosMenu] = useState(false);
  const [canvasName, setCanvasName] = useState("");

  const isDuplicate = (() => {
    const target = (canvasName ?? "").trim().toLowerCase();
    if (!target) return false;
    const storedNames = loadSavedCanvases().map((c) => c.name);
    const allNames = new Set([
      ...savedCanvasNames.map((n) => n.toLowerCase()),
      ...storedNames.map((n) => n.toLowerCase()),
    ]);
    return allNames.has(target);
  })();

  const saveWithMode = (saveMode: "replace" | "new") => {
    const trimmed = (canvasName ?? "").trim();
    if (!trimmed) return;
    onSave(trimmed, saveMode);
    setShowSavePopover(false);
  };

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

        {/* Design-mode editing helpers: Undo, Redo, Tidy Layout, Snap-to-Grid */}
        {isDesign && (
          <div className="flex flex-row items-center gap-1 shrink-0">
            <button
              type="button"
              title="Undo (Ctrl+Z)"
              disabled={!canUndo}
              onClick={onUndo}
              className="p-2 bg-white hover:bg-slate-100 disabled:opacity-35 disabled:cursor-not-allowed rounded shadow cursor-pointer text-slate-700"
            >
              <MdUndo size={17} />
            </button>
            <button
              type="button"
              title="Redo (Ctrl+Y)"
              disabled={!canRedo}
              onClick={onRedo}
              className="p-2 bg-white hover:bg-slate-100 disabled:opacity-35 disabled:cursor-not-allowed rounded shadow cursor-pointer text-slate-700"
            >
              <MdRedo size={17} />
            </button>
            <button
              type="button"
              title="Tidy Layout (arrange left-to-right)"
              onClick={onAutoLayout}
              className="p-2 bg-white hover:bg-slate-100 rounded shadow cursor-pointer text-slate-700"
            >
              <MdAutoFixHigh size={17} />
            </button>
            <button
              type="button"
              title={snapToGrid ? "Snap-to-Grid: ON" : "Snap-to-Grid: OFF"}
              onClick={onToggleSnapToGrid}
              className={`p-2 rounded shadow cursor-pointer transition-colors ${
                snapToGrid
                  ? "bg-blue-600 text-white hover:bg-blue-700"
                  : "bg-white text-slate-700 hover:bg-slate-100"
              }`}
            >
              <MdGridOn size={17} />
            </button>
          </div>
        )}

        {/* Live Restart, Pause / Resume, Speed selector & Chaos presets (visible during Simulate mode) */}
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
              title={paused ? "Resume packets (Space)" : "Pause packets (Space)"}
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
                  className={`px-2 py-2 text-xs font-mono font-semibold cursor-pointer transition-colors whitespace-nowrap ${
                    speed === opt
                      ? "bg-blue-600 text-white"
                      : "text-slate-600 hover:bg-slate-100"
                  }`}
                >
                  {opt}x
                </button>
              ))}
            </div>

            {/* Interactive Chaos Scenarios dropdown */}
            <div className="relative shrink-0">
              <button
                type="button"
                title="Inject live chaos faults"
                onClick={() => setShowChaosMenu((prev) => !prev)}
                className="px-3 py-2 bg-orange-600 hover:bg-orange-700 text-white rounded shadow cursor-pointer flex flex-row items-center gap-1.5 text-xs font-semibold whitespace-nowrap"
              >
                <MdWhatshot size={15} />
                <span>Chaos</span>
              </button>

              {showChaosMenu && (
                <div className="absolute left-0 mt-2 w-64 bg-white rounded-lg shadow-xl border border-slate-200 p-1.5 z-50 whitespace-normal">
                  <button
                    type="button"
                    onClick={() => {
                      setShowChaosMenu(false);
                      onChaosRandomCrash();
                    }}
                    className="w-full text-left px-2.5 py-2 rounded hover:bg-red-50 cursor-pointer"
                  >
                    <div className="text-xs font-bold text-red-700">
                      Random Node Crash
                    </div>
                    <div className="text-[11px] text-slate-500">
                      Kills a random alive backend worker
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowChaosMenu(false);
                      onChaosPartition();
                    }}
                    className="w-full text-left px-2.5 py-2 rounded hover:bg-orange-50 cursor-pointer"
                  >
                    <div className="text-xs font-bold text-orange-700">
                      Network Partition
                    </div>
                    <div className="text-[11px] text-slate-500">
                      50% packet drop + 800ms latency on all edges
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowChaosMenu(false);
                      onChaosSlowMobile();
                    }}
                    className="w-full text-left px-2.5 py-2 rounded hover:bg-amber-50 cursor-pointer"
                  >
                    <div className="text-xs font-bold text-amber-700">
                      3G Mobile Everywhere
                    </div>
                    <div className="text-[11px] text-slate-500">
                      300ms ±100ms jitter + 5% drop on all edges
                    </div>
                  </button>
                  <div className="border-t border-slate-200 my-1" />
                  <button
                    type="button"
                    onClick={() => {
                      setShowChaosMenu(false);
                      onChaosHealAll();
                    }}
                    className="w-full text-left px-2.5 py-2 rounded hover:bg-emerald-50 cursor-pointer"
                  >
                    <div className="text-xs font-bold text-emerald-700">
                      Heal All Faults
                    </div>
                    <div className="text-[11px] text-slate-500">
                      Revives all dead nodes & restores edge defaults
                    </div>
                  </button>
                </div>
              )}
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

        {/* Save canvas to Library button with inline name & replace/new popover */}
        <div className="relative shrink-0">
          <button
            type="button"
            title="Save canvas to Library"
            onClick={() => {
              setConfirmClear(false);
              setShowExamples(false);
              setCanvasName(activeCanvasName ?? "");
              setShowSavePopover((prev) => !prev);
            }}
            className={`p-2.5 rounded shadow cursor-pointer transition-colors ${
              showSavePopover
                ? "bg-blue-50 text-blue-600 ring-1 ring-blue-300"
                : "bg-white hover:bg-slate-100 text-slate-700"
            }`}
          >
            <FaRegSave size={16} />
          </button>

          {showSavePopover && (
            <div className="absolute left-1/2 -translate-x-1/2 mt-2 w-72 bg-white rounded-lg shadow-xl border border-slate-200 p-3 z-50 whitespace-normal">
              <div className="text-xs font-bold text-slate-800 mb-1">
                Save Canvas to Library
              </div>
              <input
                type="text"
                autoFocus
                placeholder="e.g. My URL Shortener"
                value={canvasName}
                onChange={(e) => setCanvasName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !isDuplicate) saveWithMode("new");
                  if (e.key === "Escape") setShowSavePopover(false);
                }}
                className="w-full border border-slate-300 rounded px-2.5 py-1.5 text-xs text-slate-800 mb-2.5 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />

              {isDuplicate ? (
                <div className="bg-amber-50 border border-amber-200 rounded p-2">
                  <div className="text-[11px] font-semibold text-amber-900 mb-2">
                    &ldquo;{canvasName.trim()}&rdquo; already exists. Replace it or save as a new copy?
                  </div>
                  <div className="flex flex-row justify-end gap-1.5">
                    <button
                      type="button"
                      onClick={() => setShowSavePopover(false)}
                      className="px-2 py-1 text-[11px] font-semibold text-slate-600 hover:bg-slate-100 rounded cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={() => saveWithMode("new")}
                      className="px-2 py-1 text-[11px] font-semibold text-blue-700 bg-blue-100 hover:bg-blue-200 rounded cursor-pointer"
                    >
                      Create New
                    </button>
                    <button
                      type="button"
                      onClick={() => saveWithMode("replace")}
                      className="px-2 py-1 text-[11px] font-semibold text-white bg-amber-600 hover:bg-amber-700 rounded cursor-pointer"
                    >
                      Replace
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex flex-row justify-end gap-1.5">
                  <button
                    type="button"
                    onClick={() => setShowSavePopover(false)}
                    className="px-2.5 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={!(canvasName ?? "").trim()}
                    onClick={() => saveWithMode("new")}
                    className="px-2.5 py-1 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-40 rounded cursor-pointer"
                  >
                    Save
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Clear canvas button with inline confirmation popover (disabled during simulation) */}
        <div className="relative shrink-0">
          <button
            type="button"
            title="Clear canvas"
            disabled={!isDesign}
            onClick={() => {
              setShowExamples(false);
              setConfirmClear((prev) => !prev);
            }}
            className={`p-2.5 rounded shadow cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed transition-colors ${
              confirmClear
                ? "bg-red-50 text-red-600 ring-1 ring-red-300"
                : "bg-white hover:bg-slate-100 text-slate-700"
            }`}
          >
            <GiCardDiscard size={16} />
          </button>

          {confirmClear && isDesign && (
            <div className="absolute left-1/2 -translate-x-1/2 mt-2 w-56 bg-white rounded-lg shadow-xl border border-slate-200 p-3 z-50 whitespace-normal">
              <div className="text-xs font-bold text-slate-800 mb-1">
                Clear canvas?
              </div>
              <p className="text-[11px] text-slate-500 mb-2.5">
                This removes all components, groups, notes, and edges.
              </p>
              <div className="flex flex-row justify-end gap-1.5">
                <button
                  type="button"
                  onClick={() => setConfirmClear(false)}
                  className="px-2.5 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setConfirmClear(false);
                    onClear();
                  }}
                  className="px-2.5 py-1 text-xs font-semibold text-white bg-red-600 hover:bg-red-700 rounded cursor-pointer"
                >
                  Clear
                </button>
              </div>
            </div>
          )}
        </div>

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
            <div className="absolute right-0 mt-2 w-72 max-h-[70vh] overflow-y-auto bg-white rounded-lg shadow-xl border border-slate-200 p-1.5 z-50 flex flex-col">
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
