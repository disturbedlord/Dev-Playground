/**
 * @file savedCanvases.ts
 * @description localStorage CRUD for user-saved full canvases ("Saved Canvases"
 * section in LibraryPanel), allowing users to name, store, reload, and delete
 * complete system designs locally.
 */

import type { DesignDoc } from "../Types/design";
import { uid } from "../utils/uid";

const SAVED_CANVASES_KEY = "savedCanvases.v1";
const ACTIVE_CANVAS_NAME_KEY = "activeCanvasName.v1";

/** Return the name of the last loaded/saved canvas across page reloads. */
export function getActiveCanvasName(): string {
  try {
    return localStorage.getItem(ACTIVE_CANVAS_NAME_KEY) ?? "";
  } catch {
    return "";
  }
}

/** Persist the name of the currently active saved canvas. */
export function setActiveCanvasNameStore(name: string): void {
  try {
    if (name.trim()) {
      localStorage.setItem(ACTIVE_CANVAS_NAME_KEY, name.trim());
    } else {
      localStorage.removeItem(ACTIVE_CANVAS_NAME_KEY);
    }
  } catch {
    // Ignore storage errors
  }
}

/** A named system design snapshot saved by the user to their Library. */
export type SavedCanvas = {
  id: string;
  name: string;
  savedAt: string;
  doc: DesignDoc;
};

/**
 * Load all user-saved canvases from localStorage (newest first).
 */
export function loadSavedCanvases(): SavedCanvas[] {
  try {
    const raw = localStorage.getItem(SAVED_CANVASES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as SavedCanvas[];
    return Array.isArray(parsed) ? parsed : [];
  } catch (err) {
    console.error("Failed to load saved canvases:", err);
    return [];
  }
}

/**
 * Save a full DesignDoc into the user's Library.
 * - `mode === "replace"`: overwrites an existing canvas with the same name (case-insensitive).
 * - `mode === "new"`: always creates a new entry, appending ` (2)`, ` (3)`, ... if needed.
 */
export function saveCanvasToLibrary(
  name: string,
  doc: DesignDoc,
  mode: "replace" | "new" = "replace",
): SavedCanvas {
  const cleanName = name.trim();
  const existing = loadSavedCanvases();

  if (mode === "replace") {
    const filtered = existing.filter(
      (c) => c.name.toLowerCase() !== cleanName.toLowerCase(),
    );
    const entry: SavedCanvas = {
      id: `canvas-${uid()}`,
      name: cleanName,
      savedAt: new Date().toLocaleDateString(),
      doc,
    };
    localStorage.setItem(SAVED_CANVASES_KEY, JSON.stringify([entry, ...filtered]));
    return entry;
  }

  // "new" mode: deduplicate name with " (2)", " (3)", ...
  const lowerNames = new Set(existing.map((c) => c.name.toLowerCase()));
  let uniqueName = cleanName;
  let suffix = 2;
  while (lowerNames.has(uniqueName.toLowerCase())) {
    uniqueName = `${cleanName} (${suffix++})`;
  }

  const entry: SavedCanvas = {
    id: `canvas-${uid()}`,
    name: uniqueName,
    savedAt: new Date().toLocaleDateString(),
    doc,
  };
  localStorage.setItem(SAVED_CANVASES_KEY, JSON.stringify([entry, ...existing]));
  return entry;
}

/**
 * Delete a saved canvas from the user's Library by ID.
 */
export function deleteSavedCanvas(id: string): void {
  const remaining = loadSavedCanvases().filter((c) => c.id !== id);
  localStorage.setItem(SAVED_CANVASES_KEY, JSON.stringify(remaining));
}
