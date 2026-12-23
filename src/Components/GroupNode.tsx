/**
 * @file GroupNode.tsx
 * @description Visual-only parent-child Group Box node for organizing related
 * components (e.g. "VPC", "Auth Cluster", "Data Tier") on the canvas.
 *
 * Uses local draft state while editing the group label so changing the node's
 * technical ID only commits on Enter/Blur (preventing input focus loss).
 */

import { NodeResizer } from "@xyflow/react";
import { memo, useState } from "react";
import { MdDeleteOutline } from "react-icons/md";
import { useDesignContext } from "../Contexts/DesignContext";
import { ACCENT_COLORS } from "../Library/icons";
import type { ComponentData } from "../Types/design";

type GroupNodeProps = {
  data: ComponentData;
  selected: boolean;
};

/**
 * Resizable, labeled parent-child Group Box rendered behind child components.
 */
const GroupNode = ({ data, selected }: GroupNodeProps) => {
  const { dispatch, mode } = useDesignContext();
  const [editing, setEditing] = useState(false);
  const [draftLabel, setDraftLabel] = useState(data.label);

  const isSimulating = mode === "Simulate";
  const accent = data.color || "#3B82F6";

  const commitRename = () => {
    setEditing(false);
    const trimmed = draftLabel.trim();
    if (trimmed && trimmed !== data.label) {
      dispatch({
        type: "node/update",
        id: data.id,
        patch: { label: trimmed },
      });
    } else {
      setDraftLabel(data.label);
    }
  };

  return (
    <div
      className="w-full h-full rounded-xl border-2 border-hidden relative select-none"
      style={{
        borderColor: accent,
        backgroundColor: `${accent}14`,
      }}
    >
      {/* Resize handles shown when selected in Design mode */}
      {!isSimulating && (
        <NodeResizer
          color={accent}
          minWidth={180}
          minHeight={120}
          isVisible={selected}
          handleStyle={{ width: 12, height: 12, borderRadius: 3 }}
          lineStyle={{ borderWidth: 2 }}
        />
      )}

      {/* Top label bar (double-click to rename) */}
      <div
        className="nodrag nopan absolute left-2 -top-3.5 px-2 py-0.5 rounded-md text-xs font-bold text-white shadow-xs flex flex-row items-center gap-1.5 cursor-text"
        style={{ backgroundColor: accent }}
        onDoubleClick={(e) => {
          if (isSimulating) return;
          e.stopPropagation();
          setDraftLabel(data.label);
          setEditing(true);
        }}
      >
        {editing && !isSimulating ? (
          <input
            type="text"
            value={draftLabel}
            autoFocus
            onBlur={commitRename}
            onKeyDown={(e) => {
              if (e.key === "Enter") commitRename();
              if (e.key === "Escape") {
                setDraftLabel(data.label);
                setEditing(false);
              }
            }}
            onChange={(e) => setDraftLabel(e.target.value)}
            className="bg-white/25 text-white placeholder-white/70 outline-none px-1 rounded w-36 text-xs font-bold"
          />
        ) : (
          <span>{data.label}</span>
        )}
      </div>

      {/* Selected controls: color tint swatches + Ungroup/Delete button */}
      {selected && !isSimulating && (
        <div className="nodrag nopan absolute right-2 -top-7 bg-white/95 border border-slate-200 rounded-md shadow-sm px-2 py-1 flex flex-row items-center gap-1.5">
          {ACCENT_COLORS.slice(0, 6).map((c) => (
            <button
              key={c}
              type="button"
              title="Change group color"
              onClick={(e) => {
                e.stopPropagation();
                dispatch({
                  type: "node/update",
                  id: data.id,
                  patch: { color: c },
                });
              }}
              className={`w-3.5 h-3.5 rounded-full cursor-pointer border ${
                accent === c ? "border-slate-900 scale-110" : "border-white"
              }`}
              style={{ backgroundColor: c }}
            />
          ))}
          <div className="w-px h-3.5 bg-slate-200 mx-0.5" />
          <button
            type="button"
            title="Ungroup & remove box (keeps components)"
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
    </div>
  );
};

export default memo(GroupNode);
