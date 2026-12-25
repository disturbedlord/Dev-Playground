/**
 * @file setup.ts
 * @description Global Vitest setup: registers jest-dom matchers, cleans up React
 * Testing Library DOM after each test, and polyfills ResizeObserver for React Flow.
 */

import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach } from "vitest";

// Minimal ResizeObserver polyfill required by React Flow in jsdom.
if (typeof globalThis.ResizeObserver === "undefined") {
  globalThis.ResizeObserver = class ResizeObserver {
    observe(): void {}
    unobserve(): void {}
    disconnect(): void {}
  };
}

afterEach(() => {
  cleanup();
  localStorage.clear();
});
