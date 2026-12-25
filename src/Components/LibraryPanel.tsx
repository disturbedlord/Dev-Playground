/**
 * @file LibraryPanel.tsx
 * @description Left-hand template palette showing Built-in and user-saved
 * ("My templates") components, with collapsible sections and a panel collapse toggle.
 *
 * Users can either click a card to drop a new component at the center of the
 * viewport, or drag a card directly onto the React Flow canvas. Disabled
 * during Simulate mode so the graph cannot be mutated mid-run.
 */

import { Panel } from "@xyflow/react";
import { useState } from "react";
import {
  MdChevronLeft,
  MdChevronRight,
  MdDashboard,
  MdDeleteOutline,
  MdExpandLess,
  MdExpandMore,
  MdOutlineSelectAll,
  MdTextFields,
} from "react-icons/md";
import { builtInTemplates } from "../Library";
import type { Template } from "../Library/types";
import type { SavedCanvas } from "../Persistence/savedCanvases";
import type { CanvasMode } from "../Types/design";

type LibraryPanelProps = {
  mode: CanvasMode;
  drawGroupMode: boolean;
  userTemplates: Template[];
  savedCanvases: SavedCanvas[];
  onAddTemplate: (template: Template) => void;
  onDeleteUserTemplate: (id: string) => void;
  onLoadSavedCanvas: (canvas: SavedCanvas) => void;
  onDeleteSavedCanvas: (id: string) => void;
  onToggleDrawGroup: () => void;
  onAddText: () => void;
};

/**
 * Floating top-left palette of built-in, annotation, user-saved templates, and saved canvases.
 */
export function LibraryPanel({
  mode,
  drawGroupMode,
  userTemplates,
  savedCanvases,
  onAddTemplate,
  onDeleteUserTemplate,
  onLoadSavedCanvas,
  onDeleteSavedCanvas,
  onToggleDrawGroup,
  onAddText,
}: LibraryPanelProps) {
  const disabled = mode === "Simulate";
  const [panelOpen, setPanelOpen] = useState(true);
  const [annotateOpen, setAnnotateOpen] = useState(true);
  const [builtInOpen, setBuiltInOpen] = useState(true);
  const [myTemplatesOpen, setMyTemplatesOpen] = useState(true);
  const [savedCanvasesOpen, setSavedCanvasesOpen] = useState(true);

  const handleDragStart = (
    event: React.DragEvent<HTMLDivElement>,
    templateId: string,
  ) => {
    if (disabled) {
      event.preventDefault();
      return;
    }
    event.dataTransfer.setData("application/x-template-id", templateId);
    event.dataTransfer.effectAllowed = "move";
  };

  if (!panelOpen) {
    return (
      <Panel position="top-left">
        <button
          type="button"
          title="Expand component library"
          onClick={() => setPanelOpen(true)}
          className="bg-white/95 hover:bg-slate-100 rounded-lg shadow-md border border-slate-200 px-2.5 py-2 flex flex-row items-center gap-1 text-xs font-bold text-slate-700 cursor-pointer select-none"
        >
          <span>Library</span>
          <MdChevronRight size={18} />
        </button>
      </Panel>
    );
  }

  return (
    <Panel
      position="top-left"
      className="scrollbar-custom bg-white/95 rounded-lg shadow-md border border-slate-200 w-60 max-h-[calc(100vh-2rem)] p-3 select-none overflow-auto"
    >
      {/* Top header with panel collapse button */}
      <div className="flex flex-row items-center justify-between mb-2 pb-1.5 border-b border-slate-200">
        <span className="text-xs font-bold text-slate-800">Library</span>
        <button
          type="button"
          title="Collapse library panel"
          onClick={() => setPanelOpen(false)}
          className="text-slate-500 hover:text-slate-800 cursor-pointer p-0.5 rounded hover:bg-slate-100"
        >
          <MdChevronLeft size={18} />
        </button>
      </div>

      {/* Collapsible Annotate section (Draw Group Box + Text Annotation) */}
      <button
        type="button"
        onClick={() => setAnnotateOpen((prev) => !prev)}
        className="w-full flex flex-row items-center justify-between text-xs font-bold uppercase tracking-wider text-slate-500 hover:text-slate-800 mb-2 cursor-pointer"
      >
        <span>Annotate (2)</span>
        {annotateOpen ? <MdExpandLess size={18} /> : <MdExpandMore size={18} />}
      </button>

      {annotateOpen && (
        <div className="flex flex-col gap-1.5 mb-4">
          <button
            type="button"
            disabled={disabled}
            onClick={onToggleDrawGroup}
            className={`w-full text-left flex flex-row items-start gap-2.5 p-2 rounded-md border transition-colors ${
              disabled
                ? "opacity-50 cursor-not-allowed border-slate-100"
                : drawGroupMode
                  ? "bg-blue-50 border-blue-500 cursor-pointer"
                  : "border-slate-100 hover:bg-slate-100 cursor-pointer"
            }`}
          >
            <MdOutlineSelectAll
              size={20}
              className="shrink-0 mt-0.5 text-blue-600"
            />
            <div className="min-w-0">
              <div className="text-xs font-semibold text-slate-800">
                {drawGroupMode ? "Drawing Group Box..." : "Group Box"}
              </div>
              <div className="text-[11px] text-slate-500 leading-tight">
                {drawGroupMode
                  ? "Drag a box on canvas (Esc to cancel)"
                  : "Draw a box around components to group them"}
              </div>
            </div>
          </button>

          <div
            draggable={!disabled}
            onDragStart={(e) => {
              if (disabled) {
                e.preventDefault();
                return;
              }
              e.dataTransfer.setData("application/x-annotate-type", "text");
              e.dataTransfer.effectAllowed = "move";
            }}
            onClick={() => !disabled && onAddText()}
            className={`flex flex-row items-start gap-2.5 p-2 rounded-md border border-slate-100 transition-colors ${
              disabled
                ? "opacity-50 cursor-not-allowed"
                : "hover:bg-slate-100 cursor-pointer"
            }`}
          >
            <MdTextFields
              size={20}
              className="shrink-0 mt-0.5 text-slate-700"
            />
            <div className="min-w-0">
              <div className="text-xs font-semibold text-slate-800">Text</div>
              <div className="text-[11px] text-slate-500 leading-tight">
                Add a freeform text note anywhere on canvas
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Collapsible Built-in Components section */}
      <button
        type="button"
        onClick={() => setBuiltInOpen((prev) => !prev)}
        className="w-full flex flex-row items-center justify-between text-xs font-bold uppercase tracking-wider text-slate-500 hover:text-slate-800 mb-2 cursor-pointer"
      >
        <span>Built-in ({builtInTemplates.length})</span>
        {builtInOpen ? <MdExpandLess size={18} /> : <MdExpandMore size={18} />}
      </button>

      {builtInOpen && (
        <div className="scrollbar-custom flex flex-col gap-1.5 max-h-96 overflow-y-auto">
          {builtInTemplates.map((tpl) => {
            const Icon = tpl.icon;
            return (
              <div
                key={tpl.id}
                draggable={!disabled}
                onDragStart={(e) => handleDragStart(e, tpl.id)}
                onClick={() => !disabled && onAddTemplate(tpl)}
                className={`flex flex-row items-start gap-2.5 p-2 rounded-md border border-slate-100 transition-colors ${
                  disabled
                    ? "opacity-50 cursor-not-allowed"
                    : "hover:bg-slate-100 cursor-pointer"
                }`}
              >
                <Icon
                  size={20}
                  style={{ color: tpl.color }}
                  className="shrink-0 mt-0.5"
                />
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-slate-800 truncate">
                    {tpl.name}
                  </div>
                  <div className="text-[11px] text-slate-500 leading-tight line-clamp-2">
                    {tpl.description}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Collapsible User-saved templates section */}
      <button
        type="button"
        onClick={() => setMyTemplatesOpen((prev) => !prev)}
        className="w-full flex flex-row items-center justify-between text-xs font-bold uppercase tracking-wider text-slate-500 hover:text-slate-800 mt-4 mb-2 cursor-pointer"
      >
        <span>My Templates ({userTemplates.length})</span>
        {myTemplatesOpen ? (
          <MdExpandLess size={18} />
        ) : (
          <MdExpandMore size={18} />
        )}
      </button>

      {myTemplatesOpen &&
        (userTemplates.length === 0 ? (
          <div className="text-[11px] text-slate-400 italic px-1">
            Select a node and click &ldquo;Save template&rdquo; to reuse it
            here.
          </div>
        ) : (
          <div className="flex flex-col gap-1.5">
            {userTemplates.map((tpl) => {
              const Icon = tpl.icon;
              return (
                <div
                  key={tpl.id}
                  draggable={!disabled}
                  onDragStart={(e) => handleDragStart(e, tpl.id)}
                  onClick={() => !disabled && onAddTemplate(tpl)}
                  className={`flex flex-row items-start justify-between gap-2 p-2 rounded-md border border-slate-100 transition-colors ${
                    disabled
                      ? "opacity-50 cursor-not-allowed"
                      : "hover:bg-slate-100 cursor-pointer"
                  }`}
                >
                  <div className="flex flex-row items-start gap-2 min-w-0">
                    <Icon
                      size={18}
                      style={{ color: tpl.color }}
                      className="shrink-0 mt-0.5"
                    />
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-slate-800 truncate">
                        {tpl.name}
                      </div>
                      <div className="text-[11px] text-slate-500 leading-tight truncate">
                        {tpl.description}
                      </div>
                    </div>
                  </div>

                  {!disabled && (
                    <button
                      type="button"
                      title="Delete template"
                      onClick={(e) => {
                        e.stopPropagation();
                        onDeleteUserTemplate(tpl.id);
                      }}
                      className="text-slate-400 hover:text-red-500 cursor-pointer shrink-0"
                    >
                      <MdDeleteOutline size={16} />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        ))}

      {/* Collapsible Saved Canvases section */}
      <button
        type="button"
        onClick={() => setSavedCanvasesOpen((prev) => !prev)}
        className="w-full flex flex-row items-center justify-between text-xs font-bold uppercase tracking-wider text-slate-500 hover:text-slate-800 mt-4 mb-2 cursor-pointer"
      >
        <span>Saved Canvases ({savedCanvases.length})</span>
        {savedCanvasesOpen ? (
          <MdExpandLess size={18} />
        ) : (
          <MdExpandMore size={18} />
        )}
      </button>

      {savedCanvasesOpen &&
        (savedCanvases.length === 0 ? (
          <div className="text-[11px] text-slate-400 italic px-1">
            Click Save in the toolbar to store your canvas here.
          </div>
        ) : (
          <div className="flex flex-col gap-1.5 overflow-y-auto  max-h-96">
            {savedCanvases.map((canvas) => (
              <div
                key={canvas.id}
                onClick={() => !disabled && onLoadSavedCanvas(canvas)}
                className={`flex flex-row items-start justify-between gap-2 p-2 rounded-md border border-slate-100 transition-colors ${
                  disabled
                    ? "opacity-50 cursor-not-allowed"
                    : "hover:bg-slate-100 cursor-pointer"
                }`}
              >
                <div className="flex flex-row items-start gap-2 min-w-0">
                  <MdDashboard
                    size={17}
                    className="shrink-0 mt-0.5 text-blue-600"
                  />
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-slate-800 truncate">
                      {canvas.name}
                    </div>
                    <div className="text-[10px] text-slate-500">
                      {canvas.doc.nodes.length} nodes · {canvas.savedAt}
                    </div>
                  </div>
                </div>

                {!disabled && (
                  <button
                    type="button"
                    title="Delete saved canvas"
                    onClick={(e) => {
                      e.stopPropagation();
                      onDeleteSavedCanvas(canvas.id);
                    }}
                    className="text-slate-400 hover:text-red-500 cursor-pointer shrink-0"
                  >
                    <MdDeleteOutline size={16} />
                  </button>
                )}
              </div>
            ))}
          </div>
        ))}
    </Panel>
  );
}
