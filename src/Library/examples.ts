/**
 * @file examples.ts
 * @description Pre-built, ready-to-run interview system design examples.
 *
 * Each example pairs a real product-style Display UI (not a raw JSON log box)
 * with domain-specific Server scripts so users can interact with the system
 * just like a real mini-app while watching messages flow across the canvas.
 */

import type { Edge, Node } from "@xyflow/react";
import type { ComponentData, DesignDoc, EdgeData } from "../Types/design";
import { getTemplate } from "./index";

/** Metadata + factory for a loadable starter system design. */
export type SystemExample = {
  id: string;
  name: string;
  description: string;
  build: () => DesignDoc;
};

/** Helper to instantiate a node from a built-in template with overrides. */
function makeNode(
  id: string,
  templateId: string,
  label: string,
  position: { x: number; y: number },
  overrides?: {
    code?: string;
    config?: Record<string, number | string | boolean>;
    width?: number;
    height?: number;
  },
): Node<ComponentData> {
  const tpl = getTemplate(templateId);
  const config: Record<string, number | string | boolean> = {};
  for (const p of tpl.configSchema) {
    config[p.key] = p.default;
  }
  if (overrides?.config) {
    Object.assign(config, overrides.config);
  }

  return {
    id,
    type: "componentNode",
    position,
    data: {
      id,
      label,
      code: overrides?.code ?? tpl.code,
      templateId: tpl.id,
      config,
      configSchema: tpl.configSchema.map((p) => ({ ...p })),
    },
    style: {
      width: overrides?.width ?? (templateId === "display" ? 340 : 160),
      height: overrides?.height ?? (templateId === "display" ? 260 : 72),
    },
  };
}

/** Helper to instantiate a directed messageEdge with an optional routing label. */
function makeEdge(
  source: string,
  target: string,
  label?: string,
): Edge<EdgeData> {
  return {
    id: `e-${source}-${target}`,
    source,
    target,
    type: "messageEdge",
    data: {
      from: source,
      to: target,
      ...(label ? { label } : {}),
    },
  };
}

// ============================================================================
// Example 1: URL Shortener
// ============================================================================

const URL_SHORTENER_DISPLAY_HTML = `<style>
  * { box-sizing: border-box; font-family: system-ui, -apple-system, sans-serif; }
  body { margin: 0; padding: 14px; background: #f8fafc; color: #0f172a; font-size: 12px; }
  h3 { margin: 0 0 10px; font-size: 14px; color: #0f172a; display: flex; align-items: center; gap: 6px; }
  .bar { display: flex; gap: 6px; }
  input { flex: 1; padding: 7px 10px; border: 1px solid #cbd5e1; border-radius: 8px; font-size: 12px; outline: none; background: #fff; }
  input:focus { border-color: #2563eb; }
  button { padding: 7px 12px; border: none; border-radius: 8px; font-weight: 600; cursor: pointer; background: #2563eb; color: #fff; font-size: 12px; white-space: nowrap; }
  button:disabled { opacity: 0.6; cursor: wait; }
  .card { margin-top: 12px; padding: 10px 12px; background: #fff; border: 1px solid #e2e8f0; border-radius: 8px; display: none; }
  .card.show { display: block; }
  .label { font-size: 10px; text-transform: uppercase; letter-spacing: 0.04em; color: #64748b; font-weight: 700; }
  .short-link { display: inline-block; margin-top: 4px; font-size: 14px; font-weight: 700; color: #2563eb; text-decoration: underline; cursor: pointer; }
  .meta { margin-top: 6px; font-size: 11px; color: #475569; }
  .resolved { margin-top: 8px; padding: 6px 8px; background: #ecfdf5; border: 1px solid #a7f3d0; color: #065f46; border-radius: 6px; font-size: 11px; display: none; }
  .resolved.show { display: block; }
  .err { margin-top: 8px; color: #dc2626; font-size: 11px; display: none; }
  .err.show { display: block; }
</style>

<h3>🔗 Shorten a URL</h3>
<div class="bar">
  <input id="urlInput" value="https://example.com/articles/system-design-guide" placeholder="Paste a long URL..." />
  <button id="shortenBtn">Shorten</button>
</div>

<div id="err" class="err"></div>

<div id="resultCard" class="card">
  <div class="label">Your Shortened URL (click to test redirect)</div>
  <a id="shortLink" class="short-link"></a>
  <div id="meta" class="meta"></div>
  <div id="resolvedBox" class="resolved"></div>
</div>

<script>
  const urlInput = document.getElementById("urlInput");
  const shortenBtn = document.getElementById("shortenBtn");
  const resultCard = document.getElementById("resultCard");
  const shortLink = document.getElementById("shortLink");
  const meta = document.getElementById("meta");
  const resolvedBox = document.getElementById("resolvedBox");
  const errBox = document.getElementById("err");

  let currentCode = null;

  shortenBtn.onclick = async () => {
    const longUrl = urlInput.value.trim();
    if (!longUrl) return;
    errBox.className = "err";
    resolvedBox.className = "resolved";
    shortenBtn.disabled = true;
    shortenBtn.textContent = "Working...";

    try {
      const res = await Send({ op: "SHORTEN", longUrl });
      if (res && res.shortUrl) {
        currentCode = res.code;
        shortLink.textContent = res.shortUrl;
        meta.textContent = "Generated by " + (res.by || "Server");
        resultCard.className = "card show";
      } else {
        throw new Error((res && res.error) || "Failed to shorten URL");
      }
    } catch (e) {
      errBox.textContent = e.message;
      errBox.className = "err show";
    } finally {
      shortenBtn.disabled = false;
      shortenBtn.textContent = "Shorten";
    }
  };

  shortLink.onclick = async () => {
    if (!currentCode) return;
    resolvedBox.textContent = "Resolving...";
    resolvedBox.className = "resolved show";
    try {
      const t0 = Date.now();
      const res = await Send({ op: "RESOLVE", code: currentCode });
      const badge = res && res.cache ? " [" + res.cache + "]" : "";
      resolvedBox.textContent = "Redirects to: " + (res.longUrl || "Not found") + badge + " (" + (Date.now() - t0) + "ms)";
    } catch (e) {
      resolvedBox.textContent = "Error: " + e.message;
    }
  };
</script>`;

const URL_SHORTENER_SERVER_CODE = `// ============================================================
// URL SHORTENER SERVER
// Handles:
//   - { op: "SHORTEN", longUrl } -> generates a 6-char short code,
//     saves it to Cache/DB via SET, and returns { code, shortUrl }.
//   - { op: "RESOLVE", code }    -> looks up the code via GET and
//     returns { longUrl, cache }.
// ============================================================

const processingMs = Math.max(0, Number(config.processingMs) || 120);

function makeCode() {
  return Math.random().toString(36).slice(2, 8);
}

while (true) {
  const msg = await Receive();
  await Sleep(processingMs);

  const req = msg.payload || {};
  const downstream = Targets()[0];

  if (req.op === "SHORTEN") {
    const code = makeCode();
    if (downstream) {
      await Send(downstream, { op: "SET", key: code, value: req.longUrl });
    }
    Respond(msg, {
      ok: true,
      code,
      shortUrl: "https://sho.rt/" + code,
      longUrl: req.longUrl,
      by: self.label,
    });
  } else if (req.op === "RESOLVE") {
    const res = downstream
      ? await Send(downstream, { op: "GET", key: req.code })
      : { value: null };
    Respond(msg, {
      ok: true,
      code: req.code,
      longUrl: res?.value ?? null,
      cache: res?.cache ?? "DB",
      by: self.label,
    });
  } else {
    Respond(msg, { ok: false, error: "Unsupported op" });
  }
}
`;

// ============================================================================
// Example 2: Rate-Limited API (Product UI with 429 Banner)
// ============================================================================

const RATE_LIMITER_DISPLAY_HTML = `<style>
  * { box-sizing: border-box; font-family: system-ui, -apple-system, sans-serif; }
  body { margin: 0; padding: 14px; background: #f8fafc; color: #0f172a; font-size: 12px; }
  h3 { margin: 0 0 10px; font-size: 14px; }
  .actions { display: flex; gap: 8px; margin-bottom: 12px; }
  button { flex: 1; padding: 8px 10px; border: none; border-radius: 8px; font-weight: 600; cursor: pointer; color: #fff; font-size: 12px; }
  .primary { background: #2563eb; }
  .burst { background: #ea580c; }
  .stats { display: flex; gap: 8px; margin-bottom: 10px; }
  .stat { flex: 1; background: #fff; border: 1px solid #e2e8f0; border-radius: 8px; padding: 8px; text-align: center; }
  .stat-num { font-size: 18px; font-weight: 800; }
  .ok-num { color: #059669; }
  .lim-num { color: #dc2626; }
  .stat-lbl { font-size: 10px; color: #64748b; text-transform: uppercase; font-weight: 600; }
  .banner { padding: 8px 10px; border-radius: 8px; font-weight: 600; font-size: 12px; text-align: center; background: #f1f5f9; color: #475569; }
  .banner.ok { background: #ecfdf5; color: #065f46; border: 1px solid #a7f3d0; }
  .banner.limited { background: #fef2f2; color: #991b1b; border: 1px solid #fecaca; }
</style>

<h3>⚡ Public API Explorer</h3>
<div class="actions">
  <button class="primary" id="btnOne">Fetch Data</button>
  <button class="burst" id="btnBurst">Spam 6× Requests</button>
</div>

<div class="stats">
  <div class="stat">
    <div id="okCount" class="stat-num ok-num">0</div>
    <div class="stat-lbl">200 Allowed</div>
  </div>
  <div class="stat">
    <div id="limCount" class="stat-num lim-num">0</div>
    <div class="stat-lbl">429 Blocked</div>
  </div>
</div>

<div id="banner" class="banner">Click Run, then test normal vs burst traffic</div>

<script>
  const okEl = document.getElementById("okCount");
  const limEl = document.getElementById("limCount");
  const banner = document.getElementById("banner");
  let ok = 0, limited = 0;

  async function callApi() {
    try {
      const res = await Send({ op: "GET", key: "feed" });
      if (res && res.status === 429) {
        limited++;
        limEl.textContent = limited;
        banner.className = "banner limited";
        banner.textContent = "⚠ 429 Too Many Requests — Slow down!";
      } else {
        ok++;
        okEl.textContent = ok;
        banner.className = "banner ok";
        banner.textContent = "✓ 200 OK — Data loaded successfully";
      }
    } catch (e) {
      banner.className = "banner limited";
      banner.textContent = "Error: " + e.message;
    }
  }

  document.getElementById("btnOne").onclick = () => callApi();
  document.getElementById("btnBurst").onclick = () => {
    for (let i = 0; i < 6; i++) callApi();
  };
</script>`;

// ============================================================================
// Example 3: Microservices API Gateway (Profile + Orders Mini-App)
// ============================================================================

const GATEWAY_DISPLAY_HTML = `<style>
  * { box-sizing: border-box; font-family: system-ui, -apple-system, sans-serif; }
  body { margin: 0; padding: 12px; background: #f8fafc; color: #0f172a; font-size: 12px; }
  .tabs { display: flex; gap: 6px; margin-bottom: 10px; }
  button { flex: 1; padding: 7px 10px; border: 1px solid #cbd5e1; border-radius: 8px; background: #fff; font-weight: 600; cursor: pointer; font-size: 12px; color: #334155; }
  button.active { background: #4f46e5; color: #fff; border-color: #4f46e5; }
  #view { background: #fff; border: 1px solid #e2e8f0; border-radius: 8px; padding: 10px; min-height: 140px; }
  .profile { display: flex; align-items: center; gap: 10px; }
  .avatar { width: 38px; height: 38px; border-radius: 50%; background: #4f46e5; color: #fff; display: flex; align-items: center; justify-content: center; font-weight: 700; font-size: 14px; }
  .name { font-weight: 700; font-size: 14px; }
  .sub { color: #64748b; font-size: 11px; }
  .pill { display: inline-block; margin-top: 4px; background: #eef2ff; color: #4338ca; padding: 2px 6px; border-radius: 99px; font-size: 10px; font-weight: 700; }
  .order { display: flex; justify-content: space-between; align-items: center; padding: 6px 0; border-bottom: 1px solid #f1f5f9; }
  .order:last-child { border-bottom: none; }
  .status { font-size: 10px; font-weight: 700; padding: 2px 6px; border-radius: 6px; background: #ecfdf5; color: #065f46; }
</style>

<div class="tabs">
  <button id="tabProfile">👤 My Profile</button>
  <button id="tabOrders">📦 My Orders</button>
</div>
<div id="view" style="color:#64748b;">Click Run, then open Profile (/users) or Orders (/orders).</div>

<script>
  const view = document.getElementById("view");
  const tabProfile = document.getElementById("tabProfile");
  const tabOrders = document.getElementById("tabOrders");

  tabProfile.onclick = async () => {
    tabProfile.className = "active";
    tabOrders.className = "";
    view.innerHTML = "Loading profile from User Service...";
    try {
      const res = await Send({ op: "GET", path: "/users/42" });
      view.innerHTML = \`
        <div class="profile">
          <div class="avatar">\${res.initials || "U"}</div>
          <div>
            <div class="name">\${res.name || "Unknown"}</div>
            <div class="sub">\${res.email || ""}</div>
            <span class="pill">\${res.plan || "Standard"}</span>
          </div>
        </div>\`;
    } catch (e) { view.textContent = "Error: " + e.message; }
  };

  tabOrders.onclick = async () => {
    tabOrders.className = "active";
    tabProfile.className = "";
    view.innerHTML = "Loading orders from Order Service...";
    try {
      const res = await Send({ op: "GET", path: "/orders/42" });
      const list = (res && res.orders) || [];
      view.innerHTML = list.map((o) => \`
        <div class="order">
          <div><strong>\${o.item}</strong><div class="sub">\${o.id} · \${o.total}</div></div>
          <span class="status">\${o.status}</span>
        </div>\`).join("") || "No orders found.";
    } catch (e) { view.textContent = "Error: " + e.message; }
  };
</script>`;

const USER_SERVICE_CODE = `// ============================================================
// USER SERVICE (/users)
// Returns a user profile record after simulating a DB lookup.
// ============================================================

const processingMs = Math.max(0, Number(config.processingMs) || 120);

while (true) {
  const msg = await Receive();
  await Sleep(processingMs);

  const db = Targets()[0];
  if (db) await Send(db, { op: "GET", key: "user-42" });

  Respond(msg, {
    id: 42,
    initials: "AK",
    name: "Aarav Kapoor",
    email: "aarav@example.com",
    plan: "Pro Member",
    servedBy: self.label,
  });
}
`;

const ORDER_SERVICE_CODE = `// ============================================================
// ORDER SERVICE (/orders)
// Returns recent order records after simulating a DB lookup.
// ============================================================

const processingMs = Math.max(0, Number(config.processingMs) || 150);

while (true) {
  const msg = await Receive();
  await Sleep(processingMs);

  const db = Targets()[0];
  if (db) await Send(db, { op: "GET", key: "orders-42" });

  Respond(msg, {
    orders: [
      { id: "#ORD-1042", item: "Mechanical Keyboard", total: "$129", status: "Delivered" },
      { id: "#ORD-1089", item: "USB-C Dock", total: "$59", status: "In Transit" },
    ],
    servedBy: self.label,
  });
}
`;

/**
 * List of built-in starter system design examples selectable from the Toolbar.
 */
export const systemExamples: SystemExample[] = [
  {
    id: "url-shortener",
    name: "URL Shortener",
    description: "Paste a long URL -> Server generates short link -> Redis Cache -> DB",
    build: () => ({
      version: 2,
      nodes: [
        makeNode("url_shortener_ui", "display", "URL Shortener UI", { x: 260, y: 120 }, {
          code: URL_SHORTENER_DISPLAY_HTML,
        }),
        makeNode("web_client", "client", "Web Client", { x: 650, y: 210 }, {
          config: { mode: "on-demand" },
        }),
        makeNode("load_balancer", "loadBalancer", "Load Balancer", { x: 860, y: 210 }),
        makeNode("app_server_1", "server", "App Server 1", { x: 1080, y: 120 }, {
          code: URL_SHORTENER_SERVER_CODE,
        }),
        makeNode("app_server_2", "server", "App Server 2", { x: 1080, y: 300 }, {
          code: URL_SHORTENER_SERVER_CODE,
        }),
        makeNode("redis_cache", "cache", "Redis Cache", { x: 1300, y: 210 }),
        makeNode("primary_db", "database", "Primary DB", { x: 1510, y: 210 }),
      ],
      edges: [
        makeEdge("url_shortener_ui", "web_client"),
        makeEdge("web_client", "load_balancer"),
        makeEdge("load_balancer", "app_server_1"),
        makeEdge("load_balancer", "app_server_2"),
        makeEdge("app_server_1", "redis_cache"),
        makeEdge("app_server_2", "redis_cache"),
        makeEdge("redis_cache", "primary_db"),
      ],
    }),
  },
  {
    id: "rate-limited-api",
    name: "Rate-Limited API",
    description: "API Explorer UI -> Client -> Token Bucket -> Server -> DB",
    build: () => ({
      version: 2,
      nodes: [
        makeNode("api_explorer_ui", "display", "API Explorer UI", { x: 260, y: 140 }, {
          code: RATE_LIMITER_DISPLAY_HTML,
        }),
        makeNode("api_client", "client", "API Client", { x: 650, y: 220 }, {
          config: { mode: "on-demand" },
        }),
        makeNode("rate_limiter", "rateLimiter", "Rate Limiter", { x: 870, y: 220 }, {
          config: { capacity: 4, refillPerSec: 1 },
        }),
        makeNode("api_server", "server", "API Server", { x: 1090, y: 220 }),
        makeNode("database", "database", "Database", { x: 1310, y: 220 }),
      ],
      edges: [
        makeEdge("api_explorer_ui", "api_client"),
        makeEdge("api_client", "rate_limiter"),
        makeEdge("rate_limiter", "api_server"),
        makeEdge("api_server", "database"),
      ],
    }),
  },
  {
    id: "microservices-gateway",
    name: "Microservices API Gateway",
    description: "Shop App UI -> Client -> API Gateway (/users, /orders) -> Services -> DB",
    build: () => ({
      version: 2,
      nodes: [
        makeNode("shop_app_ui", "display", "Shop App UI", { x: 260, y: 140 }, {
          code: GATEWAY_DISPLAY_HTML,
        }),
        makeNode("web_client", "client", "Web Client", { x: 650, y: 220 }, {
          config: { mode: "on-demand" },
        }),
        makeNode("api_gateway", "apiGateway", "API Gateway", { x: 870, y: 220 }),
        makeNode("user_service", "server", "User Service", { x: 1120, y: 120 }, {
          code: USER_SERVICE_CODE,
        }),
        makeNode("order_service", "server", "Order Service", { x: 1120, y: 310 }, {
          code: ORDER_SERVICE_CODE,
        }),
        makeNode("shared_db", "database", "Shared DB", { x: 1360, y: 220 }),
      ],
      edges: [
        makeEdge("shop_app_ui", "web_client"),
        makeEdge("web_client", "api_gateway"),
        makeEdge("api_gateway", "user_service", "/users"),
        makeEdge("api_gateway", "order_service", "/orders"),
        makeEdge("user_service", "shared_db"),
        makeEdge("order_service", "shared_db"),
      ],
    }),
  },
];
