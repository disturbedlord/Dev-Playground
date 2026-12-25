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
    zIndex: 2,
  };
}

/** Helper to instantiate a Group Box node for starter examples. */
function makeGroup(
  id: string,
  label: string,
  position: { x: number; y: number },
  width: number,
  height: number,
  color = "#3B82F6",
): Node<ComponentData> {
  return {
    id,
    type: "groupNode",
    position,
    zIndex: -10,
    data: {
      id,
      label,
      code: "",
      templateId: "group",
      color,
      config: {},
      configSchema: [],
    },
    style: { width, height },
  };
}

/** Helper to instantiate a directed messageEdge with optional routing label & handles. */
function makeEdge(
  source: string,
  target: string,
  label?: string,
  sourceHandle = "right",
  targetHandle = "left",
): Edge<EdgeData> {
  return {
    id: `e-${source}-${target}`,
    source,
    target,
    sourceHandle,
    targetHandle,
    type: "messageEdge",
    zIndex: 1,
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
// URL SHORTENER SERVER (using 'nanoid' npm package via Import())
// Handles:
//   - { op: "SHORTEN", longUrl } -> generates a 6-char short code
//     using nanoid(6) from npm, saves it to Cache/DB via SET,
//     and returns { code, shortUrl }.
//   - { op: "RESOLVE", code }    -> looks up the code via GET and
//     returns { longUrl, cache }.
// ============================================================

const { nanoid } = await Import("nanoid");
const processingMs = Math.max(0, Number(config.processingMs) || 120);

while (true) {
  const msg = await Receive();
  await Sleep(processingMs);

  const req = msg.payload || {};
  const downstream = Targets()[0];

  if (req.op === "SHORTEN") {
    const code = nanoid(6);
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

// ============================================================================
// Example 4: Live 2-User Chat App (Alice UI + Bob UI <-> Chat Server -> Pub/Sub)
// ============================================================================

function makeChatDisplayHtml(user: string, accent: string): string {
  return `<style>
  * { box-sizing: border-box; font-family: system-ui, -apple-system, sans-serif; }
  body { margin: 0; padding: 10px; background: #f8fafc; color: #0f172a; font-size: 12px; display: flex; flex-direction: column; height: 100vh; }
  .feed { flex: 1; overflow-y: auto; display: flex; flex-direction: column; gap: 6px; padding-bottom: 8px; }
  .msg { max-width: 82%; padding: 6px 9px; border-radius: 10px; font-size: 12px; line-height: 1.3; }
  .me { align-self: flex-end; background: ${accent}; color: #fff; border-bottom-right-radius: 2px; }
  .them { align-self: flex-start; background: #e2e8f0; color: #0f172a; border-bottom-left-radius: 2px; }
  .who { font-size: 9px; font-weight: 700; opacity: 0.8; margin-bottom: 2px; }
  .bar { display: flex; gap: 6px; padding-top: 6px; border-top: 1px solid #e2e8f0; }
  input { flex: 1; padding: 6px 8px; border: 1px solid #cbd5e1; border-radius: 8px; font-size: 12px; outline: none; }
  button { padding: 6px 12px; border: none; border-radius: 8px; background: ${accent}; color: #fff; font-weight: 600; cursor: pointer; font-size: 12px; }
</style>
<div id="feed" class="feed">
  <div style="color:#94a3b8;font-size:11px;text-align:center;margin-top:8px;">Click Run, then send a message as ${user}!</div>
</div>
<div class="bar">
  <input id="inp" placeholder="Message as ${user}..." />
  <button id="sendBtn">Send</button>
</div>
<script>
  const ME = ${JSON.stringify(user)};
  const feed = document.getElementById("feed");
  const inp = document.getElementById("inp");
  let first = true;

  function addBubble(sender, text) {
    if (first) { feed.innerHTML = ""; first = false; }
    const div = document.createElement("div");
    div.className = "msg " + (sender === ME ? "me" : "them");
    div.innerHTML = '<div class="who">' + sender + '</div>' + text;
    feed.appendChild(div);
    feed.scrollTop = feed.scrollHeight;
  }

  async function send() {
    const text = inp.value.trim();
    if (!text) return;
    inp.value = "";
    try {
      await Send({ op: "CHAT", sender: ME, text });
    } catch (e) {
      addBubble("System", "Error: " + e.message);
    }
  }

  document.getElementById("sendBtn").onclick = send;
  inp.onkeydown = (e) => { if (e.key === "Enter") send(); };

  onMessage((payload) => {
    if (payload && payload.text) {
      addBubble(payload.sender || "?", payload.text);
    }
  });
</script>`;
}

const CHAT_SERVER_CODE = `// ============================================================
// CHAT SERVER
// Receives chat messages from Alice or Bob, publishes them to
// the Pub/Sub Broker, and acknowledges the sender.
// ============================================================

while (true) {
  const msg = await Receive();
  const broker = Targets()[0];
  if (broker) {
    await Send(broker, msg.payload);
  }
  Respond(msg, { ok: true });
}
`;

// ============================================================================
// Example 5: Sharded Database Demo
// ============================================================================

const SHARDED_DB_DISPLAY_HTML = `<style>
  * { box-sizing: border-box; font-family: system-ui, -apple-system, sans-serif; }
  body { margin: 0; padding: 12px; background: #f8fafc; color: #0f172a; font-size: 12px; }
  h3 { margin: 0 0 8px; font-size: 13px; }
  .row { display: flex; gap: 6px; margin-bottom: 6px; }
  input { flex: 1; padding: 6px 8px; border: 1px solid #cbd5e1; border-radius: 6px; font-size: 12px; }
  button { padding: 6px 10px; border: none; border-radius: 6px; font-weight: 600; cursor: pointer; color: #fff; font-size: 12px; }
  .set { background: #059669; }
  .seed { background: #d97706; width: 100%; }
  #status { margin-top: 8px; padding: 8px; background: #fff; border: 1px solid #e2e8f0; border-radius: 6px; font-size: 11px; color: #334155; }
</style>
<h3>🗄️ Sharded Key-Value Store</h3>
<div class="row">
  <input id="k" value="user:alice" placeholder="Key" />
  <input id="v" value="Pro Plan" placeholder="Value" />
  <button class="set" id="btnSet">Save</button>
</div>
<button class="seed" id="btnSeed">Seed 6 Sample Keys Across Shards</button>
<div id="status">Tip: Open the Live Data drawer on each DB Shard, then click Seed!</div>
<script>
  const status = document.getElementById("status");
  const kEl = document.getElementById("k");
  const vEl = document.getElementById("v");

  document.getElementById("btnSet").onclick = async () => {
    status.textContent = "Writing " + kEl.value + "...";
    try {
      await Send({ op: "SET", key: kEl.value.trim(), value: vEl.value.trim() });
      status.textContent = "✓ Saved " + kEl.value + " to its owning shard!";
    } catch (e) { status.textContent = "Error: " + e.message; }
  };

  document.getElementById("btnSeed").onclick = async () => {
    const samples = [
      ["user:alice", "Admin"], ["user:bob", "Editor"], ["user:cara", "Viewer"],
      ["order:101", "$49"], ["order:102", "$120"], ["order:103", "$19"],
    ];
    status.textContent = "Seeding 6 keys across 3 shards...";
    await Promise.all(samples.map(([key, value]) => Send({ op: "SET", key, value })));
    status.textContent = "✓ Seeded 6 keys! Check each shard's Live Data drawer.";
  };
</script>`;

// ============================================================================
// Example 6: Circuit Breaker Failover Demo
// ============================================================================

const CIRCUIT_BREAKER_DISPLAY_HTML = `<style>
  * { box-sizing: border-box; font-family: system-ui, -apple-system, sans-serif; }
  body { margin: 0; padding: 12px; background: #f8fafc; color: #0f172a; font-size: 12px; }
  h3 { margin: 0 0 8px; font-size: 13px; }
  .row { display: flex; gap: 6px; margin-bottom: 10px; }
  button { flex: 1; padding: 7px 10px; border: none; border-radius: 8px; font-weight: 600; cursor: pointer; color: #fff; font-size: 12px; }
  .ping { background: #2563eb; }
  .auto { background: #7c3aed; }
  .auto.on { background: #dc2626; }
  .badge { padding: 10px; border-radius: 8px; text-align: center; font-weight: 700; font-size: 13px; background: #f1f5f9; color: #475569; }
  .badge.ok { background: #ecfdf5; color: #065f46; border: 1px solid #a7f3d0; }
  .badge.open { background: #fef2f2; color: #991b1b; border: 1px solid #fecaca; }
  .hint { margin-top: 8px; font-size: 11px; color: #64748b; }
</style>
<h3>🛡️ Circuit Breaker Monitor</h3>
<div class="row">
  <button class="ping" id="btnPing">Send Request</button>
  <button class="auto" id="btnAuto">Start Auto-Ping</button>
</div>
<div id="badge" class="badge">Idle — click Run & Start Auto-Ping</div>
<div class="hint">Click <b>Kill</b> on Backend Server to trip OPEN, then <b>Revive</b> to watch it recover!</div>
<script>
  const badge = document.getElementById("badge");
  const btnAuto = document.getElementById("btnAuto");
  let timer = null;

  async function ping() {
    try {
      const res = await Send({ op: "GET", key: "health" });
      if (res && res.circuit === "OPEN") {
        badge.className = "badge open";
        badge.textContent = "🔴 CIRCUIT OPEN — Fast-failing (503)";
      } else if (res && res.status === 503) {
        badge.className = "badge open";
        badge.textContent = "🟠 Backend Failing (" + (res.error || "503") + ")";
      } else {
        badge.className = "badge ok";
        badge.textContent = "🟢 CIRCUIT CLOSED — 200 OK";
      }
    } catch (e) {
      badge.className = "badge open";
      badge.textContent = "Error: " + e.message;
    }
  }

  document.getElementById("btnPing").onclick = ping;
  btnAuto.onclick = () => {
    if (timer) {
      clearInterval(timer);
      timer = null;
      btnAuto.textContent = "Start Auto-Ping";
      btnAuto.className = "auto";
    } else {
      ping();
      timer = setInterval(ping, 1200);
      btnAuto.textContent = "Stop Auto-Ping";
      btnAuto.className = "auto on";
    }
  };
</script>`;

// ============================================================================
// Example 0: DNS Resolution + Browser (inspired by user's DNS demo!)
// ============================================================================

const DNS_BROWSER_DISPLAY_HTML = `<style>
  * { box-sizing: border-box; font-family: system-ui, -apple-system, sans-serif; }
  body { margin: 0; padding: 0; background: #fff; color: #0f172a; font-size: 12px; display: flex; flex-direction: column; height: 100vh; }
  .bar { display: flex; gap: 6px; padding: 8px; background: #f1f5f9; border-bottom: 1px solid #e2e8f0; }
  input { flex: 1; padding: 6px 10px; border: 1px solid #cbd5e1; border-radius: 6px; font-size: 12px; outline: none; background: #fff; }
  button.go { padding: 6px 14px; border: none; border-radius: 6px; background: #2563eb; color: #fff; font-weight: 600; cursor: pointer; font-size: 12px; }
  .bookmarks { display: flex; gap: 5px; padding: 5px 8px; background: #f8fafc; border-bottom: 1px solid #e2e8f0; flex-wrap: wrap; }
  .bm { padding: 2px 8px; border: 1px solid #cbd5e1; border-radius: 99px; background: #fff; font-size: 10px; font-weight: 600; color: #334155; cursor: pointer; }
  .bm:hover { background: #eff6ff; border-color: #3b82f6; color: #1d4ed8; }
  .status { padding: 4px 10px; font-size: 10px; font-family: monospace; color: #475569; background: #f8fafc; border-bottom: 1px solid #e2e8f0; }
  #page { flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: center; padding: 14px; text-align: center; overflow-y: auto; }
</style>
<div class="bar">
  <input id="url" value="https://google.com" placeholder="Enter URL..." />
  <button class="go" id="goBtn">Go</button>
</div>
<div class="bookmarks">
  <button class="bm" data-url="https://google.com">google.com</button>
  <button class="bm" data-url="https://github.org">github.org</button>
  <button class="bm" data-url="https://news.io">news.io</button>
  <button class="bm" data-url="https://unknown.xyz">unknown.xyz</button>
</div>
<div id="status" class="status">Click Run, then pick a bookmark or enter a domain</div>
<div id="page" style="color:#94a3b8;">Blank tab</div>

<script>
  const urlEl = document.getElementById("url");
  const statusEl = document.getElementById("status");
  const pageEl = document.getElementById("page");

  async function navigate(overrideUrl) {
    if (overrideUrl) urlEl.value = overrideUrl;
    const raw = urlEl.value.trim();
    const domain = raw.replace(/^https?:\\/\\//i, "").split("/")[0].toLowerCase();
    if (!domain) return;

    statusEl.textContent = "1. Querying Recursive Resolver for " + domain + "...";
    pageEl.innerHTML = '<div style="color:#64748b;">Resolving DNS...</div>';

    try {
      const dns = await Send("recursive_resolver", { op: "RESOLVE", domain });
      if (!dns || !dns.ip) {
        statusEl.textContent = "NXDOMAIN: " + domain + " not found";
        pageEl.innerHTML = '<div style="color:#dc2626;font-weight:700;">DNS_PROBE_FINISHED_NXDOMAIN</div><div style="font-size:11px;color:#64748b;margin-top:4px;">No A-record exists for ' + domain + '</div>';
        return;
      }

      const tag = dns.cached ? " [DNS CACHE HIT]" : " [Root -> " + (dns.tld || "TLD") + " -> Auth]";
      statusEl.textContent = "2. Resolved " + domain + " -> " + dns.ip + tag + " · Fetching HTTP...";

      const http = await Send(dns.targetId, { op: "GET", path: "/", host: domain });
      statusEl.textContent = "200 OK · " + domain + " (" + dns.ip + ")" + tag;
      pageEl.innerHTML = (http && http.html) || "<div>Empty response</div>";
    } catch (e) {
      statusEl.textContent = "Error: " + e.message;
      pageEl.innerHTML = '<div style="color:#dc2626;">' + e.message + '</div>';
    }
  }

  document.getElementById("goBtn").onclick = () => navigate();
  urlEl.onkeydown = (e) => { if (e.key === "Enter") navigate(); };
  document.querySelectorAll(".bm").forEach((btn) => {
    btn.onclick = () => navigate(btn.getAttribute("data-url"));
  });
</script>`;

const DNS_RECURSIVE_RESOLVER_CODE = `// ============================================================
// RECURSIVE DNS RESOLVER
// Checks local DNS cache first; on miss, walks:
//   Root (.) -> TLD (.com or .org/.io) -> Authoritative NS
// Caches resolved IPs and displays them live via SetView.
// ============================================================

const dnsCache = new Map();
SetView(dnsCache);

while (true) {
  const msg = await Receive();
  const domain = String(msg.payload?.domain || "").toLowerCase();

  if (dnsCache.has(domain)) {
    const cached = dnsCache.get(domain);
    Log(\`DNS Cache HIT: \${domain} -> \${cached.ip}\`);
    Respond(msg, { ...cached, cached: true });
    continue;
  }

  try {
    // 1. Ask Root NS which TLD server owns this extension
    const rootRes = await Send("root_level_domain", { op: "LOOKUP_TLD", domain });
    if (!rootRes?.next) { Respond(msg, { error: "NXDOMAIN" }); continue; }

    // 2. Ask the TLD NS for the Authoritative server
    const tldRes = await Send(rootRes.next, { op: "LOOKUP_AUTH", domain });
    if (!tldRes?.next) { Respond(msg, { error: "NXDOMAIN" }); continue; }

    // 3. Ask Authoritative NS for the A-record IP
    const authRes = await Send(tldRes.next, { op: "LOOKUP_A", domain });
    if (!authRes?.ip) { Respond(msg, { error: "NXDOMAIN" }); continue; }

    const record = { ip: authRes.ip, targetId: authRes.targetId, tld: rootRes.tld };
    dnsCache.set(domain, record);
    SetView(new Map([...dnsCache.entries()].map(([k, v]) => [k, v.ip])));
    Respond(msg, { ...record, cached: false });
  } catch (err) {
    Log("DNS lookup failed: " + err.message, LogLevel.Error);
    Respond(msg, { error: err.message });
  }
}
`;

const DNS_ROOT_CODE = `// ============================================================
// ROOT LEVEL DOMAIN SERVER (.)
// Routes .com -> tld_com, and .org / .io -> tld_org_io.
// ============================================================

const tlds = new Map([
  [".com", "tld_com"],
  [".org", "tld_org_io"],
  [".io", "tld_org_io"],
]);
SetView(tlds);

while (true) {
  const msg = await Receive();
  await Sleep(70);
  const domain = String(msg.payload?.domain || "");
  const ext = "." + domain.split(".").pop();
  const next = tlds.get(ext) ?? null;
  Respond(msg, { next, tld: ext });
}
`;

const DNS_TLD_COM_CODE = `// ============================================================
// .COM TLD SERVER
// Directs google.com to the Authoritative Name Server.
// ============================================================

const zones = new Map([["google.com", "authoritative_name_server"]]);
SetView(zones);

while (true) {
  const msg = await Receive();
  await Sleep(70);
  const domain = String(msg.payload?.domain || "");
  Respond(msg, { next: zones.get(domain) ?? null });
}
`;

const DNS_TLD_ORG_IO_CODE = `// ============================================================
// .ORG / .IO TLD SERVER
// Directs github.org and news.io to the Authoritative NS.
// ============================================================

const zones = new Map([
  ["github.org", "authoritative_name_server"],
  ["news.io", "authoritative_name_server"],
]);
SetView(zones);

while (true) {
  const msg = await Receive();
  await Sleep(70);
  const domain = String(msg.payload?.domain || "");
  Respond(msg, { next: zones.get(domain) ?? null });
}
`;

const DNS_AUTH_CODE = `// ============================================================
// AUTHORITATIVE NAME SERVER
// Holds A-records for google.com, github.org, and news.io.
// ============================================================

const records = new Map([
  ["google.com", { ip: "8.8.8.8", targetId: "8_8_8_8" }],
  ["github.org", { ip: "140.82.1.1", targetId: "140_82_1_1" }],
  ["news.io", { ip: "104.21.5.5", targetId: "104_21_5_5" }],
]);
SetView(new Map([...records.entries()].map(([k, v]) => [k, v.ip])));

while (true) {
  const msg = await Receive();
  await Sleep(70);
  const domain = String(msg.payload?.domain || "");
  const rec = records.get(domain);
  Respond(msg, rec ?? { ip: null });
}
`;

const GOOGLE_WEB_SERVER_CODE = `// ============================================================
// GOOGLE WEB SERVER (8.8.8.8)
// ============================================================

const HTML = \`
  <div style="font-size:34px;font-weight:700;letter-spacing:-1px;margin-bottom:12px;">
    <span style="color:#4285F4">G</span><span style="color:#EA4335">o</span><span style="color:#FBBC05">o</span><span style="color:#4285F4">g</span><span style="color:#34A853">l</span><span style="color:#EA4335">e</span>
  </div>
  <input placeholder="Search Google" style="width:85%;max-width:250px;padding:6px 12px;border:1px solid #cbd5e1;border-radius:99px;font-size:12px;margin-bottom:10px;outline:none;" />
  <div style="display:flex;gap:8px;justify-content:center;">
    <span style="background:#f1f5f9;padding:5px 10px;border-radius:4px;font-size:11px;color:#334155;">Google Search</span>
    <span style="background:#f1f5f9;padding:5px 10px;border-radius:4px;font-size:11px;color:#334155;">I'm Feeling Lucky</span>
  </div>
\`;

while (true) {
  const msg = await Receive();
  await Sleep(90);
  Respond(msg, { status: 200, html: HTML });
}
`;

const GITHUB_WEB_SERVER_CODE = `// ============================================================
// GITHUB WEB SERVER (140.82.1.1)
// ============================================================

const HTML = \`
  <div style="text-align:left;width:100%;max-width:280px;border:1px solid #e2e8f0;border-radius:8px;padding:12px;background:#f8fafc;">
    <div style="font-weight:700;font-size:14px;color:#0f172a;">🐙 github.org / Dev-Playground</div>
    <div style="font-size:11px;color:#475569;margin-top:4px;">Interactive System Sketch Simulator in React + Web Workers.</div>
    <div style="display:flex;gap:10px;margin-top:10px;font-size:11px;font-weight:600;color:#334155;">
      <span>⭐ 1.2k</span><span>🍴 184</span><span style="color:#059669;">● TypeScript</span>
    </div>
  </div>
\`;

while (true) {
  const msg = await Receive();
  await Sleep(90);
  Respond(msg, { status: 200, html: HTML });
}
`;

const NEWS_WEB_SERVER_CODE = `// ============================================================
// TECHNEWS WEB SERVER (104.21.5.5)
// ============================================================

const HTML = \`
  <div style="text-align:left;width:100%;max-width:280px;">
    <div style="background:#ea580c;color:#fff;font-weight:700;padding:5px 8px;border-radius:6px 6px 0 0;font-size:12px;">📰 news.io — Top Stories</div>
    <div style="border:1px solid #e2e8f0;border-top:none;border-radius:0 0 6px 6px;padding:8px;font-size:11px;display:flex;flex-direction:column;gap:6px;">
      <div><b>1.</b> Building a Browser DNS Simulator in 100 Lines</div>
      <div><b>2.</b> Why Recursive Resolvers Cache A-Records</div>
      <div><b>3.</b> Show HN: Visual Distributed Systems Canvas</div>
    </div>
  </div>
\`;

while (true) {
  const msg = await Receive();
  await Sleep(90);
  Respond(msg, { status: 200, html: HTML });
}
`;

// ============================================================================
// Example -1: Agentic LLM (ReAct Loop + Tool Calling + Live Memory)
// ============================================================================

const AGENT_CHAT_DISPLAY_HTML = `<style>
  * { box-sizing: border-box; font-family: system-ui, -apple-system, sans-serif; }
  body { margin: 0; padding: 10px; background: #f8fafc; color: #0f172a; font-size: 12px; display: flex; flex-direction: column; height: 100vh; }
  .chips { display: flex; gap: 4px; flex-wrap: wrap; margin-bottom: 6px; }
  .chip { padding: 3px 8px; border: 1px solid #cbd5e1; border-radius: 99px; background: #fff; font-size: 10px; font-weight: 600; color: #334155; cursor: pointer; }
  .chip:hover { background: #eff6ff; border-color: #3b82f6; color: #1d4ed8; }
  .feed { flex: 1; overflow-y: auto; display: flex; flex-direction: column; gap: 8px; padding-bottom: 8px; }
  .bubble { padding: 8px 10px; border-radius: 10px; font-size: 12px; line-height: 1.4; max-width: 92%; }
  .user { align-self: flex-end; background: #2563eb; color: #fff; }
  .ai { align-self: flex-start; background: #fff; border: 1px solid #e2e8f0; color: #0f172a; }
  .steps { margin-top: 6px; padding-top: 6px; border-top: 1px dashed #e2e8f0; font-family: monospace; font-size: 10px; color: #475569; }
  .bar { display: flex; gap: 6px; padding-top: 6px; border-top: 1px solid #e2e8f0; }
  input { flex: 1; padding: 6px 8px; border: 1px solid #cbd5e1; border-radius: 8px; font-size: 12px; outline: none; }
  button.send { padding: 6px 12px; border: none; border-radius: 8px; background: #7c3aed; color: #fff; font-weight: 600; cursor: pointer; font-size: 12px; }
</style>
<div class="chips">
  <button class="chip" data-q="Calculate 245 * 18 + 90">🧮 245 * 18 + 90</button>
  <button class="chip" data-q="Search how DNS caching works">🔍 Search DNS</button>
  <button class="chip" data-q="Remember my name is Avinash">🧠 Remember name</button>
  <button class="chip" data-q="What is my name?">💭 Recall name</button>
</div>
<div id="feed" class="feed">
  <div style="color:#94a3b8;font-size:11px;text-align:center;margin-top:8px;">Click Run, then ask the Agent a question to watch the ReAct loop!</div>
</div>
<div class="bar">
  <input id="inp" placeholder="Ask the Agent..." />
  <button class="send" id="sendBtn">Ask</button>
</div>
<script>
  const feed = document.getElementById("feed");
  const inp = document.getElementById("inp");
  let first = true;

  function addMsg(role, html) {
    if (first) { feed.innerHTML = ""; first = false; }
    const div = document.createElement("div");
    div.className = "bubble " + role;
    div.innerHTML = html;
    feed.appendChild(div);
    feed.scrollTop = feed.scrollHeight;
    return div;
  }

  async function ask(override) {
    const prompt = (override || inp.value).trim();
    if (!prompt) return;
    inp.value = "";
    addMsg("user", prompt);
    const thinking = addMsg("ai", '<span style="color:#64748b;">🤖 Agent thinking &amp; calling tools...</span>');

    try {
      const res = await Send({ op: "ASK", prompt });
      const traceHtml = (res.steps || [])
        .map((s, i) => \`<div><b>Step \${i + 1}:</b> \${s}</div>\`)
        .join("");
      thinking.innerHTML =
        '<div>' + (res.answer || "No answer") + '</div>' +
        (traceHtml ? '<div class="steps">' + traceHtml + '</div>' : "");
    } catch (e) {
      thinking.innerHTML = '<span style="color:#dc2626;">Error: ' + e.message + '</span>';
    }
  }

  document.getElementById("sendBtn").onclick = () => ask();
  inp.onkeydown = (e) => { if (e.key === "Enter") ask(); };
  document.querySelectorAll(".chip").forEach((c) => {
    c.onclick = () => ask(c.getAttribute("data-q"));
  });
</script>`;

const AGENT_ORCHESTRATOR_CODE = `// ============================================================
// AGENT ORCHESTRATOR (ReAct Loop: Reason -> Act -> Observe)
// Loops up to 4 steps:
//   1. Calls llm_model with the user prompt + observations so far
//   2. If LLM returns a tool_call, invokes the matching tool
//   3. Feeds the tool's observation back to llm_model
//   4. Returns the final answer + step trace to the Chat UI
// ============================================================

const maxSteps = Math.max(1, Number(config.maxSteps) || 4);

while (true) {
  const msg = await Receive();
  const prompt = String(msg.payload?.prompt || "");
  const observations = [];
  const steps = [];

  SetView(\`Prompt: \${prompt}\\nStatus: Thinking...\`);

  let finalAnswer = "I reached my step limit without a final answer.";

  for (let step = 1; step <= maxSteps; step++) {
    const plan = await Send("llm_model", { op: "REASON", prompt, observations });

    if (plan.type === "final") {
      steps.push(\`LLM -> Final Answer\`);
      finalAnswer = plan.answer;
      break;
    }

    if (plan.type === "tool_call") {
      steps.push(\`LLM -> Call \${plan.tool}(\${JSON.stringify(plan.input)})\`);
      SetView(\`Prompt: \${prompt}\\nStep \${step}: Calling \${plan.tool}...\`);

      try {
        const toolRes = await Send(plan.tool, plan.input);
        observations.push({ tool: plan.tool, input: plan.input, result: toolRes });
        steps.push(\`\${plan.tool} -> \${JSON.stringify(toolRes)}\`);
      } catch (err) {
        observations.push({ tool: plan.tool, error: err.message });
        steps.push(\`\${plan.tool} ERROR -> \${err.message}\`);
      }
    }
  }

  SetView(\`Last Prompt: \${prompt}\\nSteps: \${steps.length}\\nDone!\`);
  Respond(msg, { answer: finalAnswer, steps });
}
`;

const AGENT_LLM_CODE = `// ============================================================
// LLM MODEL (Mock ReAct Planner + Optional Real Gemini API)
// Default (apiKey = ""): deterministic mock ReAct planner that
// decides when to call tool_calculator, tool_search, or memory_store.
// Optional: paste a Gemini API key in Config to call Gemini live!
// ============================================================

const latencyMs = Math.max(50, Number(config.latencyMs) || 250);
const apiKey = String(config.apiKey || "").trim();

while (true) {
  const msg = await Receive();
  await Sleep(latencyMs);

  const prompt = String(msg.payload?.prompt || "");
  const observations = msg.payload?.observations || [];
  const lower = prompt.toLowerCase();

  // Optional real Gemini API mode when user supplies an API key in Config
  if (apiKey && observations.length > 0) {
    try {
      const resp = await fetch(
        \`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=\${apiKey}\`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [{ parts: [{ text: \`User: \${prompt}\\nTool observations: \${JSON.stringify(observations)}\\nAnswer concisely:\` }] }],
          }),
        },
      );
      const data = await resp.json();
      const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
      if (text) {
        Respond(msg, { type: "final", answer: text });
        continue;
      }
    } catch (e) {
      Log("Gemini API fallback to mock: " + e.message, LogLevel.Warning);
    }
  }

  // If we already have a tool observation, synthesize the final answer!
  if (observations.length > 0) {
    const last = observations[observations.length - 1];
    if (last.tool === "tool_calculator") {
      Respond(msg, { type: "final", answer: \`The result is **\${last.result?.result}**.\` });
    } else if (last.tool === "tool_search") {
      Respond(msg, { type: "final", answer: \`Here's what I found: \${last.result?.snippet}\` });
    } else if (last.tool === "memory_store") {
      const r = last.result;
      const answer = r?.op === "SET"
        ? \`Got it! I saved "\${r.key} = \${r.value}" to my Memory Store.\`
        : r?.found
          ? \`From memory, your \${r.key} is **\${r.value}**.\`
          : \`I checked my Memory Store, but I don't have "\${r?.key}" saved yet.\`;
      Respond(msg, { type: "final", answer });
    } else {
      Respond(msg, { type: "final", answer: JSON.stringify(last.result) });
    }
    continue;
  }

  // Step 1: Decide which tool to call based on user intent
  const mathMatch = prompt.match(/([0-9]+\\s*[+\\-*/]\\s*[0-9+\\-*/()\\s]+)/);
  if (mathMatch) {
    Respond(msg, { type: "tool_call", tool: "tool_calculator", input: { expr: mathMatch[1].trim() } });
    continue;
  }

  const rememberMatch = prompt.match(/remember\\s+(?:my\\s+)?([a-zA-Z0-9_]+)\\s+is\\s+(.+)/i);
  if (rememberMatch) {
    Respond(msg, {
      type: "tool_call",
      tool: "memory_store",
      input: { op: "SET", key: rememberMatch[1].toLowerCase(), value: rememberMatch[2].trim() },
    });
    continue;
  }

  if (lower.includes("my name") || lower.includes("recall")) {
    Respond(msg, { type: "tool_call", tool: "memory_store", input: { op: "GET", key: "name" } });
    continue;
  }

  if (lower.includes("search") || lower.includes("dns") || lower.includes("redis") || lower.includes("cache")) {
    Respond(msg, { type: "tool_call", tool: "tool_search", input: { query: prompt } });
    continue;
  }

  // Direct answer without tools
  Respond(msg, {
    type: "final",
    answer: \`I'm your simulated ReAct Agent! Try asking me to calculate math, search DNS/Redis docs, or remember/recall your name.\`,
  });
}
`;

const TOOL_CALCULATOR_CODE = `// ============================================================
// TOOL: CALCULATOR
// Safely evaluates basic arithmetic expressions (+ - * / ( )).
// ============================================================

while (true) {
  const msg = await Receive();
  await Sleep(60);
  const expr = String(msg.payload?.expr || "").replace(/[^0-9+\\-*/().\\s]/g, "");
  try {
    const result = Function(\`"use strict"; return (\${expr});\`)();
    SetView(\`Last eval:\\n\${expr} = \${result}\`);
    Respond(msg, { expr, result });
  } catch {
    Respond(msg, { expr, result: "Invalid expression" });
  }
}
`;

const TOOL_SEARCH_CODE = `// ============================================================
// TOOL: WEB SEARCH
// Searches a mini knowledge base for DNS, Redis, LB, or Agent docs.
// ============================================================

const docs = [
  { k: "dns", snippet: "DNS recursive resolvers cache A-records by TTL so repeat lookups skip Root -> TLD -> Authoritative hops." },
  { k: "redis", snippet: "Redis is an in-memory key-value store supporting sub-millisecond reads and TTL expiration." },
  { k: "load", snippet: "Load balancers distribute traffic across healthy backends and fail over when a node dies." },
];

while (true) {
  const msg = await Receive();
  await Sleep(120);
  const q = String(msg.payload?.query || "").toLowerCase();
  const hit = docs.find((d) => q.includes(d.k)) ?? docs[0];
  SetView(\`Last query: "\${q}"\\nMatched: \${hit.k}\`);
  Respond(msg, { query: q, snippet: hit.snippet });
}
`;

// ============================================================================
// Example -2: Complex WhatsApp System Design (Blobs + CDN + Sharding + Pub/Sub)
// ============================================================================

function makeWhatsAppDisplayHtml(user: string, peer: string): string {
  return `<style>
  * { box-sizing: border-box; font-family: system-ui, -apple-system, sans-serif; }
  body { margin: 0; background: #efeae2; color: #111b21; font-size: 12px; display: flex; flex-direction: column; height: 100vh; }
  .hdr { background: #075e54; color: #fff; padding: 8px 10px; font-weight: 700; font-size: 12px; display: flex; justify-content: space-between; align-items: center; }
  .hdr span.sub { font-size: 10px; font-weight: 400; opacity: 0.85; }
  .feed { flex: 1; overflow-y: auto; padding: 8px; display: flex; flex-direction: column; gap: 6px; }
  .msg { max-width: 82%; padding: 6px 8px; border-radius: 8px; font-size: 12px; box-shadow: 0 1px 1px rgba(0,0,0,0.08); }
  .me { align-self: flex-end; background: #d9fdd3; }
  .them { align-self: flex-start; background: #fff; }
  .meta { font-size: 9px; color: #667781; text-align: right; margin-top: 2px; }
  .tick { font-size: 11px; margin-left: 4px; font-weight: 700; }
  .tick.sent { color: #8696a0; }
  .tick.delivered { color: #8696a0; }
  .tick.read { color: #34b7f1; }
  .media { margin-top: 4px; padding: 6px 8px; background: #f0f2f5; border-radius: 6px; font-size: 11px; border: 1px solid #d1d7db; }
  .bar { display: flex; gap: 5px; padding: 6px; background: #f0f2f5; border-top: 1px solid #d1d7db; }
  input { flex: 1; padding: 6px 8px; border: 1px solid #cbd5e1; border-radius: 99px; font-size: 12px; outline: none; background: #fff; }
  button { padding: 5px 10px; border: none; border-radius: 99px; font-weight: 600; cursor: pointer; font-size: 11px; color: #fff; }
  .send { background: #00a884; }
  .photo { background: #0284c7; }
</style>
<div class="hdr">
  <div>💬 ${user} <span class="sub">chatting with ${peer}</span></div>
  <span class="sub">online</span>
</div>
<div id="feed" class="feed">
  <div style="text-align:center;color:#667781;font-size:10px;margin-top:6px;">Click Run, then send text or a 📷 Photo!</div>
</div>
<div class="bar">
  <button class="photo" id="photoBtn" title="Upload photo to Blob Storage & CDN">📷</button>
  <input id="inp" placeholder="Type a message..." />
  <button class="send" id="sendBtn">Send</button>
</div>
<script>
  const ME = ${JSON.stringify(user)};
  const feed = document.getElementById("feed");
  const inp = document.getElementById("inp");
  let first = true;
  let seq = 0;

  // Track rendered message IDs so Pub/Sub echoes don't duplicate optimistic bubbles.
  const renderedIds = new Set();
  // Monotonic tick progression: sent (1) -> delivered (2) -> read (3).
  const tickRank = { sent: 1, delivered: 2, read: 3 };
  const tickState = new Map();

  function setTick(msgId, nextState) {
    if (!msgId) return;
    const prev = tickState.get(msgId);
    if (prev && tickRank[prev] >= tickRank[nextState]) return;
    tickState.set(msgId, nextState);
    const el = document.getElementById("tick-" + msgId);
    if (!el) return;
    el.className = "tick " + nextState;
    el.textContent = nextState === "sent" ? "✓" : "✓✓";
    el.title = nextState === "sent" ? "Sent" : nextState === "delivered" ? "Delivered" : "Read";
  }

  function renderBubble(m, initialTick) {
    if (first) { feed.innerHTML = ""; first = false; }
    if (m.msgId) renderedIds.add(m.msgId);

    const isMe = m.sender === ME;
    const div = document.createElement("div");
    div.className = "msg " + (isMe ? "me" : "them");
    if (m.msgId) div.id = "msg-" + m.msgId;

    const mediaHtml = m.mediaUrl
      ? '<div class="media">🖼️ <b>' + (m.mediaTitle || "Photo") + '</b><div class="media-url" style="font-size:9px;color:#0284c7;font-family:monospace;">' + m.mediaUrl + '</div></div>'
      : "";

    const tickInit = initialTick || "sent";
    if (isMe && m.msgId) tickState.set(m.msgId, tickInit);
    const tickHtml = isMe && m.msgId
      ? '<span class="tick ' + tickInit + '" id="tick-' + m.msgId + '" title="' + tickInit + '">' + (tickInit === "sent" ? "✓" : "✓✓") + '</span>'
      : "";

    div.innerHTML =
      '<div style="font-size:9px;font-weight:700;color:#075e54;">' + m.sender + '</div>' +
      '<div class="msg-text">' + (m.text || "") + '</div>' +
      mediaHtml +
      '<div class="meta">' + tickHtml + '</div>';
    feed.appendChild(div);
    feed.scrollTop = feed.scrollHeight;
  }

  async function sendText() {
    const text = inp.value.trim();
    if (!text) return;
    inp.value = "";
    const msgId = "msg-" + ME + "-" + (++seq);

    // 1. Optimistically render with single gray tick (sent)
    renderBubble({ msgId, sender: ME, text }, "sent");

    try {
      await Send({ op: "SEND_MSG", path: "/chat", key: msgId, msgId, sender: ME, text });
      // 2. Persisted & fanned out -> double gray tick (delivered)
      setTick(msgId, "delivered");
    } catch (e) {
      renderBubble({ sender: "System", text: "Error: " + e.message });
    }
  }

  async function sendPhoto() {
    const id = "img-" + Math.random().toString(36).slice(2, 6);
    const msgId = "msg-" + ME + "-" + (++seq);
    const title = "Sunset_" + id + ".jpg";

    // 1. Optimistically render with single gray tick while uploading
    renderBubble({
      msgId,
      sender: ME,
      text: "Uploading photo...",
      mediaTitle: title,
      mediaUrl: "Uploading to S3 + CDN...",
    }, "sent");

    try {
      // 2. Upload blob via API Gateway -> Media Service -> Blob Storage & CDN
      const upload = await Send({ op: "UPLOAD_MEDIA", path: "/media", key: id, title, sizeKb: 420 });
      const cdnUrl = upload.cdnUrl || ("https://cdn.wa.io/" + id);

      // Update optimistic bubble with real CDN URL
      const bubble = document.getElementById("msg-" + msgId);
      if (bubble) {
        const txtEl = bubble.querySelector(".msg-text");
        const urlEl = bubble.querySelector(".media-url");
        if (txtEl) txtEl.textContent = "Shared a photo!";
        if (urlEl) urlEl.textContent = cdnUrl;
      }

      // 3. Broadcast message with CDN URL
      await Send({
        op: "SEND_MSG",
        path: "/chat",
        key: msgId,
        msgId,
        sender: ME,
        text: "Shared a photo!",
        mediaUrl: cdnUrl,
        mediaTitle: title,
      });
      setTick(msgId, "delivered");
    } catch (e) {
      renderBubble({ sender: "System", text: "Media Error: " + e.message });
    }
  }

  document.getElementById("sendBtn").onclick = sendText;
  document.getElementById("photoBtn").onclick = sendPhoto;
  inp.onkeydown = (e) => { if (e.key === "Enter") sendText(); };

  onMessage((payload) => {
    if (!payload) return;

    // 3. Read receipt from peer -> turn sender's double tick blue!
    if (payload.op === "READ_RECEIPT") {
      if (payload.reader !== ME && payload.msgId) {
        setTick(payload.msgId, "read");
      }
      return;
    }

    if (payload.sender) {
      if (payload.msgId && renderedIds.has(payload.msgId)) return;
      renderBubble(payload);

      // Simulate recipient reading the message, then emit a read receipt
      if (payload.sender !== ME && payload.msgId) {
        setTimeout(() => {
          Emit({ op: "READ_RECEIPT", path: "/chat", msgId: payload.msgId, reader: ME });
        }, 900);
      }
    }
  });
</script>`;
}

const WA_CHAT_SERVER_CODE = `// ============================================================
// WHATSAPP CHAT SERVER (Cluster Node)
// Handles messages & read receipts concurrently so the server
// never blocks:
//   - READ_RECEIPT: fans out via Pub/Sub and ACKs the LB
//   - SEND_MSG: updates Presence (Redis), persists to Sharded DB,
//     and fans out via Pub/Sub in parallel, then enqueues a push
//     notification in Push Queue.
// ============================================================

async function handleMessage(msg) {
  try {
    await Sleep(50);
    const p = msg.payload || {};

    // Read receipts only need Pub/Sub fan-out + an immediate ACK for the Load Balancer
    if (p.op === "READ_RECEIPT") {
      Emit("wa_pubsub", p);
      Respond(msg, { ok: true, readAck: true, by: self.label });
      return;
    }

    // Run Presence update, Sharded DB write, and Pub/Sub fan-out in parallel
    await Promise.all([
      Send("wa_presence_cache", {
        op: "SET",
        key: "online:" + (p.sender || "user"),
        value: "online @ " + new Date().toLocaleTimeString(),
      }),
      Send("wa_shard_router", {
        op: "SET",
        key: p.key || ("m-" + Date.now()),
        value: \`\${p.sender}: \${p.text || p.mediaTitle || ""}\`,
      }),
      Send("wa_pubsub", p),
    ]);

    Emit("wa_push_queue", {
      to: p.sender === "Alice" ? "Bob" : "Alice",
      preview: p.text || "📷 Photo",
    });
    Respond(msg, { ok: true, delivered: true, by: self.label });
  } catch (err) {
    Log(\`Chat server error: \${err.message}\`, LogLevel.Error);
    Respond(msg, { ok: false, error: err.message, by: self.label });
  }
}

while (true) {
  const msg = await Receive();
  // Handle concurrently so multiple messages & read receipts never stall each other
  handleMessage(msg);
}
`;

const WA_MEDIA_SERVICE_CODE = `// ============================================================
// WHATSAPP MEDIA SERVICE
// Stores uploaded photo blobs in Blob Storage (S3) and primes
// the CDN edge cache before returning a CDN URL.
// ============================================================

while (true) {
  const msg = await Receive();
  await Sleep(80);
  const p = msg.payload || {};
  const blobKey = p.key || ("blob-" + Date.now());

  // Write blob to S3 Blob Storage
  await Send("wa_blob_storage", {
    op: "SET",
    key: blobKey,
    value: \`\${p.title || "photo.jpg"} (\${p.sizeKb || 300}KB)\`,
  });

  // Warm CDN edge
  await Send("wa_cdn", { op: "GET", key: blobKey });
  Respond(msg, { ok: true, blobKey, cdnUrl: "https://cdn.wa.io/" + blobKey });
}
`;

/**
 * List of built-in starter system design examples selectable from the Toolbar.
 */
export const systemExamples: SystemExample[] = [
  {
    id: "whatsapp-system",
    name: "WhatsApp Architecture (Full Scale)",
    description: "Alice & Bob -> Gateway -> LB -> 2 Chat Servers -> Presence Redis, Pub/Sub, Push Queue, Media/CDN/S3 & 2 DB Shards",
    build: () => ({
      version: 2,
      nodes: [
        makeGroup("wa_realtime", "Real-Time Messaging Cluster", { x: 780, y: 20 }, 660, 310, "#059669"),
        makeGroup("wa_media_tier", "Media Pipeline (Blobs + CDN)", { x: 780, y: 370 }, 660, 165, "#0284C7"),
        makeGroup("wa_db_tier", "Sharded Message DB", { x: 1490, y: 20 }, 420, 310, "#D97706"),

        makeNode("wa_alice", "display", "Alice's WhatsApp", { x: 140, y: 30 }, {
          code: makeWhatsAppDisplayHtml("Alice", "Bob"),
          width: 310,
          height: 230,
        }),
        makeNode("wa_bob", "display", "Bob's WhatsApp", { x: 140, y: 300 }, {
          code: makeWhatsAppDisplayHtml("Bob", "Alice"),
          width: 310,
          height: 230,
        }),
        makeNode("wa_gateway", "apiGateway", "API Gateway", { x: 540, y: 200 }),

        {
          ...makeNode("wa_lb", "loadBalancer", "Chat Load Balancer", { x: 25, y: 120 }),
          parentId: "wa_realtime",
        },
        {
          ...makeNode("wa_chat_1", "server", "Chat Server 1", { x: 235, y: 40 }, {
            code: WA_CHAT_SERVER_CODE,
          }),
          parentId: "wa_realtime",
        },
        {
          ...makeNode("wa_chat_2", "server", "Chat Server 2", { x: 235, y: 195 }, {
            code: WA_CHAT_SERVER_CODE,
          }),
          parentId: "wa_realtime",
        },
        {
          ...makeNode("wa_presence_cache", "cache", "Presence (Redis)", { x: 455, y: 30 }),
          parentId: "wa_realtime",
        },
        {
          ...makeNode("wa_pubsub", "pubSub", "Pub/Sub Broker", { x: 455, y: 125 }),
          parentId: "wa_realtime",
        },
        {
          ...makeNode("wa_push_queue", "messageQueue", "Push Queue", { x: 455, y: 220 }),
          parentId: "wa_realtime",
        },

        {
          ...makeNode("wa_media_service", "server", "Media Service", { x: 30, y: 50 }, {
            code: WA_MEDIA_SERVICE_CODE,
          }),
          parentId: "wa_media_tier",
        },
        {
          ...makeNode("wa_cdn", "cdn", "CDN Edge Cache", { x: 245, y: 50 }),
          parentId: "wa_media_tier",
        },
        {
          ...makeNode("wa_blob_storage", "database", "Blob Storage (S3)", { x: 465, y: 50 }, {
            config: { latencyMs: 60 },
          }),
          parentId: "wa_media_tier",
        },

        {
          ...makeNode("wa_shard_router", "shardedDb", "Shard Router", { x: 30, y: 120 }),
          parentId: "wa_db_tier",
        },
        {
          ...makeNode("wa_db_shard_1", "database", "Msg DB Shard 1", { x: 230, y: 50 }),
          parentId: "wa_db_tier",
        },
        {
          ...makeNode("wa_db_shard_2", "database", "Msg DB Shard 2", { x: 230, y: 190 }),
          parentId: "wa_db_tier",
        },
      ],
      edges: [
        makeEdge("wa_alice", "wa_gateway"),
        makeEdge("wa_bob", "wa_gateway"),
        makeEdge("wa_gateway", "wa_lb", "/chat"),
        makeEdge("wa_gateway", "wa_media_service", "/media", "bottom", "left"),
        makeEdge("wa_lb", "wa_chat_1"),
        makeEdge("wa_lb", "wa_chat_2"),
        makeEdge("wa_chat_1", "wa_presence_cache"),
        makeEdge("wa_chat_2", "wa_presence_cache"),
        makeEdge("wa_chat_1", "wa_pubsub"),
        makeEdge("wa_chat_2", "wa_pubsub"),
        makeEdge("wa_chat_1", "wa_push_queue"),
        makeEdge("wa_chat_2", "wa_push_queue"),
        makeEdge("wa_chat_1", "wa_shard_router"),
        makeEdge("wa_chat_2", "wa_shard_router"),
        makeEdge("wa_pubsub", "wa_alice", undefined, "top", "top"),
        makeEdge("wa_pubsub", "wa_bob", undefined, "bottom", "bottom"),
        makeEdge("wa_media_service", "wa_cdn"),
        makeEdge("wa_media_service", "wa_blob_storage", undefined, "bottom", "bottom"),
        makeEdge("wa_cdn", "wa_blob_storage"),
        makeEdge("wa_shard_router", "wa_db_shard_1"),
        makeEdge("wa_shard_router", "wa_db_shard_2"),
      ],
    }),
  },
  {
    id: "agentic-llm",
    name: "Agentic LLM (ReAct + Tools)",
    description: "Chat UI -> Agent Orchestrator <-> LLM Model + Calculator, Search & Memory",
    build: () => ({
      version: 2,
      nodes: [
        makeGroup("agent_core", "Agent Core", { x: 640, y: 80 }, 240, 310, "#7C3AED"),
        makeGroup("agent_tools", "Tools & Memory", { x: 960, y: 50 }, 240, 370, "#059669"),
        makeNode("agent_chat_ui", "display", "AI Agent Chat", { x: 220, y: 80 }, {
          code: AGENT_CHAT_DISPLAY_HTML,
          width: 360,
          height: 360,
        }),
        {
          ...makeNode("agent_orchestrator", "server", "Agent Orchestrator", { x: 40, y: 45 }, {
            code: AGENT_ORCHESTRATOR_CODE,
            config: { processingMs: 0, workers: 1, maxSteps: 4 },
          }),
          parentId: "agent_core",
        },
        {
          ...makeNode("llm_model", "server", "LLM Model", { x: 40, y: 195 }, {
            code: AGENT_LLM_CODE,
            config: { latencyMs: 250, apiKey: "" },
          }),
          parentId: "agent_core",
        },
        {
          ...makeNode("tool_calculator", "server", "Calculator Tool", { x: 40, y: 40 }, {
            code: TOOL_CALCULATOR_CODE,
          }),
          parentId: "agent_tools",
        },
        {
          ...makeNode("tool_search", "server", "Web Search Tool", { x: 40, y: 150 }, {
            code: TOOL_SEARCH_CODE,
          }),
          parentId: "agent_tools",
        },
        {
          ...makeNode("memory_store", "database", "Memory Store", { x: 40, y: 260 }),
          parentId: "agent_tools",
        },
      ],
      edges: [
        makeEdge("agent_chat_ui", "agent_orchestrator"),
        makeEdge("agent_orchestrator", "llm_model", "reason", "bottom", "top"),
        makeEdge("agent_orchestrator", "tool_calculator"),
        makeEdge("agent_orchestrator", "tool_search"),
        makeEdge("agent_orchestrator", "memory_store"),
      ],
    }),
  },
  {
    id: "dns-browser",
    name: "DNS Resolution + Multi-Domain Browser",
    description: "Browser (google.com, github.org, news.io) -> Recursive DNS -> Root/TLDs/Auth -> 3 Origin Servers",
    build: () => ({
      version: 2,
      nodes: [
        makeGroup("dns_group", "DNS Hierarchy", { x: 640, y: 40 }, 610, 460, "#0D9488"),
        makeGroup("origin_servers", "Origin Web Servers", { x: 640, y: 540 }, 610, 155, "#2563EB"),
        makeNode("display_ui", "display", "Web Browser", { x: 220, y: 150 }, {
          code: DNS_BROWSER_DISPLAY_HTML,
          width: 360,
          height: 370,
        }),
        {
          ...makeNode("recursive_resolver", "server", "Recursive Resolver", { x: 30, y: 195 }, {
            code: DNS_RECURSIVE_RESOLVER_CODE,
          }),
          parentId: "dns_group",
        },
        {
          ...makeNode("root_level_domain", "server", "Root Server (.)", { x: 370, y: 35 }, {
            code: DNS_ROOT_CODE,
          }),
          parentId: "dns_group",
        },
        {
          ...makeNode("tld_com", "server", ".com TLD", { x: 370, y: 140 }, {
            code: DNS_TLD_COM_CODE,
          }),
          parentId: "dns_group",
        },
        {
          ...makeNode("tld_org_io", "server", ".org / .io TLD", { x: 370, y: 245 }, {
            code: DNS_TLD_ORG_IO_CODE,
          }),
          parentId: "dns_group",
        },
        {
          ...makeNode("authoritative_name_server", "server", "Authoritative NS", { x: 370, y: 350 }, {
            code: DNS_AUTH_CODE,
          }),
          parentId: "dns_group",
        },
        {
          ...makeNode("8_8_8_8", "server", "Google (8.8.8.8)", { x: 30, y: 48 }, {
            code: GOOGLE_WEB_SERVER_CODE,
          }),
          parentId: "origin_servers",
        },
        {
          ...makeNode("140_82_1_1", "server", "GitHub (140.82.1.1)", { x: 225, y: 48 }, {
            code: GITHUB_WEB_SERVER_CODE,
          }),
          parentId: "origin_servers",
        },
        {
          ...makeNode("104_21_5_5", "server", "News (104.21.5.5)", { x: 420, y: 48 }, {
            code: NEWS_WEB_SERVER_CODE,
          }),
          parentId: "origin_servers",
        },
      ],
      edges: [
        makeEdge("display_ui", "recursive_resolver"),
        makeEdge("display_ui", "8_8_8_8", undefined, "bottom", "top"),
        makeEdge("display_ui", "140_82_1_1", undefined, "bottom", "top"),
        makeEdge("display_ui", "104_21_5_5", undefined, "bottom", "top"),
        makeEdge("recursive_resolver", "root_level_domain"),
        makeEdge("recursive_resolver", "tld_com"),
        makeEdge("recursive_resolver", "tld_org_io"),
        makeEdge("recursive_resolver", "authoritative_name_server"),
      ],
    }),
  },
  {
    id: "chat-app",
    name: "Live 2-User Chat App",
    description: "Alice UI + Bob UI chatting live through Chat Server & Pub/Sub",
    build: () => ({
      version: 2,
      nodes: [
        makeGroup("chat_backend", "Chat Backend", { x: 640, y: 120 }, 440, 210, "#9333EA"),
        makeNode("alice_chat", "display", "Alice's Chat", { x: 240, y: 60 }, {
          code: makeChatDisplayHtml("Alice", "#2563EB"),
          width: 310,
          height: 230,
        }),
        makeNode("bob_chat", "display", "Bob's Chat", { x: 240, y: 320 }, {
          code: makeChatDisplayHtml("Bob", "#059669"),
          width: 310,
          height: 230,
        }),
        {
          ...makeNode("chat_server", "server", "Chat Server", { x: 35, y: 70 }, {
            code: CHAT_SERVER_CODE,
          }),
          parentId: "chat_backend",
        },
        {
          ...makeNode("pubsub_broker", "pubSub", "Pub/Sub Broker", { x: 245, y: 70 }),
          parentId: "chat_backend",
        },
      ],
      edges: [
        makeEdge("alice_chat", "chat_server"),
        makeEdge("bob_chat", "chat_server"),
        makeEdge("chat_server", "pubsub_broker"),
        makeEdge("pubsub_broker", "alice_chat", undefined, "top", "top"),
        makeEdge("pubsub_broker", "bob_chat", undefined, "bottom", "bottom"),
      ],
    }),
  },
  {
    id: "sharded-db",
    name: "Sharded Database",
    description: "KV App UI -> Sharded DB Router -> 3 DB Shards (live data)",
    build: () => ({
      version: 2,
      nodes: [
        makeGroup("db_shards", "Database Shards", { x: 900, y: 60 }, 240, 360, "#D97706"),
        makeNode("kv_app_ui", "display", "Sharded KV UI", { x: 240, y: 120 }, {
          code: SHARDED_DB_DISPLAY_HTML,
        }),
        makeNode("shard_router", "shardedDb", "Shard Router", { x: 650, y: 205 }),
        {
          ...makeNode("db_shard_1", "database", "DB Shard 1", { x: 40, y: 40 }),
          parentId: "db_shards",
        },
        {
          ...makeNode("db_shard_2", "database", "DB Shard 2", { x: 40, y: 145 }),
          parentId: "db_shards",
        },
        {
          ...makeNode("db_shard_3", "database", "DB Shard 3", { x: 40, y: 250 }),
          parentId: "db_shards",
        },
      ],
      edges: [
        makeEdge("kv_app_ui", "shard_router"),
        makeEdge("shard_router", "db_shard_1"),
        makeEdge("shard_router", "db_shard_2"),
        makeEdge("shard_router", "db_shard_3"),
      ],
    }),
  },
  {
    id: "circuit-breaker",
    name: "Circuit Breaker Failover",
    description: "Monitor UI -> Circuit Breaker -> Killable Server -> DB",
    build: () => ({
      version: 2,
      nodes: [
        makeGroup("protected_tier", "Protected Backend", { x: 870, y: 150 }, 430, 170, "#E11D48"),
        makeNode("cb_monitor_ui", "display", "Circuit Monitor UI", { x: 240, y: 120 }, {
          code: CIRCUIT_BREAKER_DISPLAY_HTML,
        }),
        makeNode("circuit_breaker", "circuitBreaker", "Circuit Breaker", { x: 650, y: 200 }, {
          config: { failureThreshold: 3, cooldownMs: 5000 },
        }),
        {
          ...makeNode("backend_server", "server", "Backend Server", { x: 35, y: 50 }),
          parentId: "protected_tier",
        },
        {
          ...makeNode("primary_db", "database", "Primary DB", { x: 240, y: 50 }),
          parentId: "protected_tier",
        },
      ],
      edges: [
        makeEdge("cb_monitor_ui", "circuit_breaker"),
        makeEdge("circuit_breaker", "backend_server"),
        makeEdge("backend_server", "primary_db"),
      ],
    }),
  },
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
        makeNode("load_balancer", "loadBalancer", "Load Balancer", { x: 670, y: 210 }),
        makeNode("app_server_1", "server", "App Server 1", { x: 890, y: 120 }, {
          code: URL_SHORTENER_SERVER_CODE,
        }),
        makeNode("app_server_2", "server", "App Server 2", { x: 890, y: 300 }, {
          code: URL_SHORTENER_SERVER_CODE,
        }),
        makeNode("redis_cache", "cache", "Redis Cache", { x: 1110, y: 210 }),
        makeNode("primary_db", "database", "Primary DB", { x: 1320, y: 210 }),
      ],
      edges: [
        makeEdge("url_shortener_ui", "load_balancer"),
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
    description: "API Explorer UI -> Token Bucket -> Server -> DB",
    build: () => ({
      version: 2,
      nodes: [
        makeNode("api_explorer_ui", "display", "API Explorer UI", { x: 260, y: 140 }, {
          code: RATE_LIMITER_DISPLAY_HTML,
        }),
        makeNode("rate_limiter", "rateLimiter", "Rate Limiter", { x: 680, y: 220 }, {
          config: { capacity: 4, refillPerSec: 1 },
        }),
        makeNode("api_server", "server", "API Server", { x: 900, y: 220 }),
        makeNode("database", "database", "Database", { x: 1120, y: 220 }),
      ],
      edges: [
        makeEdge("api_explorer_ui", "rate_limiter"),
        makeEdge("rate_limiter", "api_server"),
        makeEdge("api_server", "database"),
      ],
    }),
  },
  {
    id: "microservices-gateway",
    name: "Microservices API Gateway",
    description: "Shop App UI -> API Gateway (/users, /orders) -> Services -> DB",
    build: () => ({
      version: 2,
      nodes: [
        makeNode("shop_app_ui", "display", "Shop App UI", { x: 260, y: 140 }, {
          code: GATEWAY_DISPLAY_HTML,
        }),
        makeNode("api_gateway", "apiGateway", "API Gateway", { x: 680, y: 220 }),
        makeNode("user_service", "server", "User Service", { x: 930, y: 120 }, {
          code: USER_SERVICE_CODE,
        }),
        makeNode("order_service", "server", "Order Service", { x: 930, y: 310 }, {
          code: ORDER_SERVICE_CODE,
        }),
        makeNode("shared_db", "database", "Shared DB", { x: 1170, y: 220 }),
      ],
      edges: [
        makeEdge("shop_app_ui", "api_gateway"),
        makeEdge("api_gateway", "user_service", "/users"),
        makeEdge("api_gateway", "order_service", "/orders"),
        makeEdge("user_service", "shared_db"),
        makeEdge("order_service", "shared_db"),
      ],
    }),
  },
];
