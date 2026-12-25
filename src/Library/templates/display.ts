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
  description:
    "Sandboxed HTML/CSS/JS UI that calls a connected Client on demand",
  icon: MdMonitor,
  color: "#0284C7",
  builtIn: true,
  configSchema: [],
  code: `
  <!--***********************************************************
  Click on 'Minimal Starter Code' for a base template
  ************************************************************-->

  <!-- ==========================================================
  DISPLAY UI (HTML + CSS + JS)
  Connect this Display to a Client (set Client mode = "on-demand").
  Available globals inside <script>:
    const res = await Send(payload);  // Call connected Client & await reply
    Emit(payload);                    // Fire-and-forget to Client
    onMessage((payload) => { ... });  // Receive pushed messages from Client
    Log(data, "Info"|"Warning"|"Error");
=========================================================== -->
 <style>
        * { box-sizing: border-box; }

        body {
            margin: 0;
            min-height: 100vh;
            display: grid;
            place-items: center;
            background: #0f1117;
            color: #e5e7eb;
            font-family: Inter, sans-serif;
        }

        h1 {
            font-size: 28px;
            letter-spacing: -1.5px;
            animation: fadeIn 1s ease both;
        }

        h1 span {
            background: linear-gradient(90deg, #818cf8, #c084fc, #818cf8);
            background-size: 200% auto;
            color: transparent;
            background-clip: text;
            animation: shimmer 3s linear infinite;
        }

        p {
            color: #9ca3af;
            font-size: 14px;
            text-align: center;
        }

        @keyframes shimmer {
            to { background-position: 200% center; }
        }

        @keyframes fadeIn {
            from { opacity: 0; transform: translateY(12px); }
            to { opacity: 1; transform: translateY(0); }
        }
    </style>

   <main>
        <h1>Dev <span>Playground</span></h1>
        <p>Hello, World!</p>
    </main>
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
