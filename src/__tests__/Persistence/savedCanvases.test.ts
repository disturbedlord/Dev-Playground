/**
 * @file savedCanvases.test.ts
 * @description Unit tests for localStorage Saved Canvases CRUD and active name tracking.
 */

import { describe, expect, it } from "vitest";
import {
  deleteSavedCanvas,
  getActiveCanvasName,
  loadSavedCanvases,
  saveCanvasToLibrary,
  setActiveCanvasNameStore,
} from "../../Persistence/savedCanvases";
import type { DesignDoc } from "../../Types/design";

const emptyDoc: DesignDoc = { version: 2, nodes: [], edges: [] };

describe("savedCanvases persistence", () => {
  it("saves, replaces case-insensitively, and deduplicates in 'new' mode", () => {
    saveCanvasToLibrary("My System", emptyDoc, "replace");
    expect(loadSavedCanvases()).toHaveLength(1);

    // Replace mode overwrites existing canvas with same name (case-insensitive).
    saveCanvasToLibrary("my system", emptyDoc, "replace");
    const afterReplace = loadSavedCanvases();
    expect(afterReplace).toHaveLength(1);
    expect(afterReplace[0].name).toBe("my system");

    // New mode appends " (2)" instead of overwriting.
    const second = saveCanvasToLibrary("My System", emptyDoc, "new");
    expect(second.name).toBe("My System (2)");
    expect(loadSavedCanvases()).toHaveLength(2);
  });

  it("deletes saved canvases by ID", () => {
    const entry = saveCanvasToLibrary("Temp", emptyDoc, "replace");
    deleteSavedCanvas(entry.id);
    expect(loadSavedCanvases()).toHaveLength(0);
  });

  it("persists and clears the active canvas name", () => {
    expect(getActiveCanvasName()).toBe("");
    setActiveCanvasNameStore("Lumina Shop");
    expect(getActiveCanvasName()).toBe("Lumina Shop");
    setActiveCanvasNameStore("   ");
    expect(getActiveCanvasName()).toBe("");
  });
});
