/**
 * @file TextNode.tsx
 * @description Visual-only text annotation node for placing notes, callouts,
 * or section headers anywhere on the canvas.
 *
 * Double-click to edit multi-line text inline (buffered in local draft state
 * and committed on Blur or Ctrl/Cmd+Enter). Skipped by SimulationEngine.
 */

import { NodeResizer } from "@xyflow/react";
import { memo, useState } from "react";
import { MdDeleteOutline } from "react-icons/md";
import { useDesignContext } from "../Contexts/DesignContext";
import type { ComponentData } from "../Types/design";

type TextNodeProps = {
  data: ComponentData;
  selected: boolean;
};

const TEXT_COLORS = ["#0F172A", "#2563EB", "#059669", "#DC2626", "#7C3AED"];

/**
 * Resizable, editable plain-text canvas annotation.
 */
const TextNode = ({ data, selected }: TextNodeProps) => {
  const { dispatch, mode } = useDesignContext();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(data.label);

  const isSimulating = mode === "Simulate";
  const textColor = data.color || "#0F172A";

  const commit = () => {
    setEditing(false);
    const next = draft.trim() || "Text";
    if (next !== data.label) {
      dispatch({
        type: "node/update",
        id: data.id,
        patch: { label: next },
      });
    } else {
      setDraft(data.label);
    }
  };

  return (
    <div
      className={`w-full h-full rounded-md p-2 relative ${
        selected ? "ring-1 ring-blue-400 bg-white/70" : "bg-transparent"
      }`}
      onDoubleClick={(e) => {
        if (isSimulating) return;
        e.stopPropagation();
        setDraft(data.label);
        setEditing(true);
      }}
    >
      {!isSimulating && (
        <NodeResizer
          color="#3B82F6"
          minWidth={100}
          minHeight={36}
          isVisible={selected}
          handleStyle={{ width: 12, height: 12, borderRadius: 3 }}
          lineStyle={{ borderWidth: 2 }}
        />
      )}

      {selected && !isSimulating && (
        <div className="nodrag nopan absolute right-0 -top-7 bg-white/95 border border-slate-200 rounded-md shadow-sm px-2 py-1 flex flex-row items-center gap-1.5">
          {TEXT_COLORS.map((c) => (
            <button
              key={c}
              type="button"
              title="Change text color"
              onClick={(e) => {
                e.stopPropagation();
                dispatch({
                  type: "node/update",
                  id: data.id,
                  patch: { color: c },
                });
              }}
              className={`w-3.5 h-3.5 rounded-full cursor-pointer border ${
                textColor === c ? "border-slate-900 scale-110" : "border-white"
              }`}
              style={{ backgroundColor: c }}
            />
          ))}
          <div className="w-px h-3.5 bg-slate-200 mx-0.5" />
          <button
            type="button"
            title="Delete annotation"
            onClick={(e) => {
              e.stopPropagation();
              dispatch({ type: "node/delete", id: data.id });
            }}
            className="text-slate-500 hover:text-red-600 cursor-pointer flex items-center"
          >
            <MdDeleteOutline size={15} />
          </button>
        </div>
      )}

      {editing && !isSimulating ? (
        <textarea
          value={draft}
          autoFocus
          onBlur={commit}
          onKeyDown={(e) => {
            if (e.key === "Escape") {
              setDraft(data.label);
              setEditing(false);
            }
            if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
              commit();
            }
          }}
          onChange={(e) => setDraft(e.target.value)}
          style={{ color: textColor }}
          className="nodrag nopan w-full h-full bg-white/90 border border-blue-400 rounded p-1 text-sm font-medium outline-none resize-none"
        />
      ) : (
        <div
          title="Double-click to edit text"
          style={{ color: textColor }}
          className="w-full h-full text-sm font-medium whitespace-pre-wrap break-words "
        >
          {data.label}
        </div>
      )}
    </div>
  );
};

export default memo(TextNode);
