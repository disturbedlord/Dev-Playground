/**
 * @file custom.ts
 * @description Built-in blank Custom component template with an API cheat sheet.
 */

import { RiCodeSSlashLine } from "react-icons/ri";
import type { Template } from "../types";

/**
 * Blank starter template for writing custom component logic from scratch.
 * Also used as the fallback when a node references a deleted user template.
 */
export const customTemplate: Template = {
  id: "custom",
  name: "Custom",
  description: "Blank component with the scripting API cheat sheet",
  icon: RiCodeSSlashLine,
  color: "#475569",
  builtIn: true,
  configSchema: [],
  code: `// ============================================================
// CUSTOM COMPONENT — Scripting API Cheat Sheet
// ============================================================
// const msg = await Receive();         // Wait for next message: { id, from, origin, payload }
// const res = await Send(to, payload); // Send along an edge & await reply (5s timeout)
// Respond(msg, payload);               // Reply to msg.origin along reversed path
// Forward(msg, to);                    // Pass msg on without waiting (LB / proxy)
// Emit(to, payload);                   // Fire-and-forget send (queues / events)
// await Sleep(ms);                     // Pause this loop for ms milliseconds
// Log(data, LogLevel.Info);            // Write to Log Viewer (Info | Warning | Error)
// SetView(data);                       // Show live Map/Object table, Array list, or text on node
// const mod = await Import("nanoid");  // Load any ESM npm package via esm.sh
// Targets();                           // Array of connected downstream component IDs
// config;                              // Object of parameter values from Config tab
// self;                                // { id, label } of this component
// ============================================================

Log(\`\${self.label} started. Connected targets: \${Targets().join(", ") || "none"}\`);

while (true) {
  const msg = await Receive();
  Log({ receivedFrom: msg.from, payload: msg.payload });
  Respond(msg, { ok: true, from: self.label });
}
`,
};
