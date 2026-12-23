/**
 * @file engineInstance.ts
 * @description Exports the singleton SimulationEngine instance shared across
 * the React UI (Flow, ComponentNode, MessageEdge).
 *
 * Unlike the legacy Runtime.ts, this does NOT load from localStorage at import
 * time. The engine is populated fresh from the active DesignDoc when Run is clicked.
 */

import { SimulationEngine } from "./SimulationEngine";

/** Singleton simulation engine used by the canvas UI. */
export const Engine = new SimulationEngine();
