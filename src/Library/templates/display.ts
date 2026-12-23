/**
 * @file display.ts
 * @description Built-in Display (HTML + CSS + JS) UI component template.
 *
 * Unlike worker-based components, Display runs inside a sandboxed iframe
 * (`sandbox="allow-scripts"`) directly on the canvas and only connects to a
 * Client component. Its `<script>` calls `await Send(payload)` to invoke the
 * connected Client on demand and render live responses.
 */

import { MdMonitor } from "react-icons/md";
import type { Template } from "../types";

/**
 * Interactive Display UI template with a starter Key/Value GET & SET form.
 */
export const displayTemplate: Template = {
  id: "display",
  name: "Display UI",
  description: "Sandboxed HTML/CSS/JS UI that calls a connected Client on demand",
  icon: MdMonitor,
  color: "#0284C7",
  builtIn: true,
  configSchema: [],
  code: `<!-- ==========================================================
  DISPLAY UI (HTML + CSS + JS)
  Connect this Display to a Client (set Client mode = "on-demand").
  Available globals inside <script>:
    const res = await Send(payload);  // Call connected Client & await reply
    Emit(payload);                    // Fire-and-forget to Client
    onMessage((payload) => { ... });  // Receive pushed messages from Client
    Log(data, "Info"|"Warning"|"Error");
=========================================================== -->
<style>
  * { box-sizing: border-box; font-family: system-ui, sans-serif; }
  body { margin: 0; padding: 10px; background: #f8fafc; color: #0f172a; font-size: 12px; }
  .row { display: flex; gap: 6px; margin-bottom: 6px; }
  input { flex: 1; padding: 5px 8px; border: 1px solid #cbd5e1; border-radius: 6px; font-size: 12px; }
  button { padding: 5px 10px; border: none; border-radius: 6px; font-weight: 600; cursor: pointer; color: #fff; font-size: 12px; }
  .get { background: #2563eb; }
  .set { background: #059669; }
  #out { background: #0f172a; color: #e2e8f0; border-radius: 6px; padding: 8px; height: 115px; overflow-y: auto; font-family: monospace; font-size: 11px; white-space: pre-wrap; }
</style>

<div class="row">
  <input id="key" value="key-1" placeholder="Key" />
  <input id="val" value="hello" placeholder="Value (for SET)" />
</div>
<div class="row">
  <button class="get" id="btnGet">GET</button>
  <button class="set" id="btnSet">SET</button>
</div>
<div id="out">Click Run, then GET or SET to call the system...</div>

<script>
  const out = document.getElementById("out");
  const keyEl = document.getElementById("key");
  const valEl = document.getElementById("val");

  function append(line) {
    out.textContent = line + "\\n" + out.textContent;
  }

  document.getElementById("btnGet").onclick = async () => {
    const key = keyEl.value.trim();
    const t0 = Date.now();
    try {
      const res = await Send({ op: "GET", key });
      append(\`GET \${key} (\${Date.now() - t0}ms): \${JSON.stringify(res)}\`);
    } catch (err) {
      append(\`ERR GET \${key}: \${err.message}\`);
    }
  };

  document.getElementById("btnSet").onclick = async () => {
    const key = keyEl.value.trim();
    const value = valEl.value;
    const t0 = Date.now();
    try {
      const res = await Send({ op: "SET", key, value });
      append(\`SET \${key} (\${Date.now() - t0}ms): \${JSON.stringify(res)}\`);
    } catch (err) {
      append(\`ERR SET \${key}: \${err.message}\`);
    }
  };

  onMessage((payload) => {
    append("PUSH: " + JSON.stringify(payload));
  });
</script>
`,
};
