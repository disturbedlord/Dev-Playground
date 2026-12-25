/**
 * @file DisplayFrame.tsx
 * @description Sandboxed `<iframe sandbox="allow-scripts">` renderer for a
 * Display UI component.
 *
 * Injects a tiny `window.postMessage` bridge into `srcDoc` so the user's
 * HTML/CSS/JS can call `await Send(payload)`, `Emit(payload)`,
 * `onMessage(fn)`, and `Log(data, level)` to talk directly to its connected
 * Client component through SimulationEngine.
 */

import { useEffect, useMemo, useRef } from "react";
import { Engine } from "../Simulation/engineInstance";
import {
  LogLevel,
  type LogLevelType,
  type SimControlEvent,
  type SimMessage,
  type TargetInfo,
} from "../Types/protocol";

type DisplayFrameProps = {
  nodeId: string;
  label: string;
  htmlCode: string;
  /** Changing this key reloads the iframe cleanly when Run/Stop toggles. */
  simRunKey?: number;
};

/**
 * Wrap the user's HTML+CSS+JS with the injected `Send / Emit / onMessage / Log`
 * bridge script. Uses a unique `nodeId` token so multiple Display iframes on
 * the same canvas never cross-talk.
 */
function buildDisplaySrcDoc(
  nodeId: string,
  htmlCode: string,
  initialTargets: string[],
  initialTargetInfo: TargetInfo[],
): string {
  const safeId = JSON.stringify(nodeId);
  const safeTargets = JSON.stringify(initialTargets);
  const safeTargetInfo = JSON.stringify(initialTargetInfo);
  const bridgeScript = `<script>
(function() {
  const NODE_ID = ${safeId};
  const pending = new Map();
  const listeners = [];
  let simPaused = false;
  let simSpeed = 1;
  let targets = ${safeTargets};
  let targetInfo = ${safeTargetInfo};

  window.addEventListener("message", function(event) {
    const data = event.data;
    if (!data || data.__simDisplayHost !== true || data.nodeId !== NODE_ID) return;

    if (data.kind === "targets") {
      targets = Array.isArray(data.targets) ? data.targets : [];
      targetInfo = Array.isArray(data.targetInfo) ? data.targetInfo : [];
      return;
    }

    if (data.kind === "control") {
      const now = Date.now();
      const prevSpeed = simSpeed;
      const prevPaused = simPaused;
      simPaused = Boolean(data.paused);
      simSpeed = Math.max(0.1, Number(data.speed) || 1);
      pending.forEach(function(entry, id) {
        if (!prevPaused && entry.timer) {
          clearTimeout(entry.timer);
          entry.timer = null;
          entry.remainingMs = Math.max(0, entry.remainingMs - (now - entry.startedAt));
        }
        if (prevSpeed !== simSpeed) {
          entry.remainingMs = Math.round((entry.remainingMs * prevSpeed) / simSpeed);
        }
        if (!simPaused) {
          entry.startedAt = now;
          entry.timer = setTimeout(function() {
            pending.delete(id);
            entry.reject(new Error("Timeout waiting for Client response"));
          }, entry.remainingMs);
        }
      });
      return;
    }

    if (data.kind === "reply" && pending.has(data.replyTo)) {
      const entry = pending.get(data.replyTo);
      if (entry.timer) clearTimeout(entry.timer);
      pending.delete(data.replyTo);
      if (data.error) entry.reject(new Error(data.error));
      else entry.resolve(data.payload);
      return;
    }

    if (data.kind === "push") {
      for (const fn of listeners) {
        try { fn(data.payload); } catch (e) { console.error(e); }
      }
    }
  });

  // Supports both Send(payload, options?) and Send(to, payload, options?).
  window.Send = function(arg1, arg2, arg3) {
    let to, payload, options;
    if (typeof arg1 === "string" && arg2 !== undefined) {
      to = arg1;
      payload = arg2;
      options = arg3;
    } else {
      to = undefined;
      payload = arg1;
      options = arg2;
    }
    const timeoutMs = (options && options.timeoutMs) || 15000;
    const msgId = (crypto && crypto.randomUUID)
      ? crypto.randomUUID()
      : String(Date.now()) + "-" + Math.random();

    return new Promise(function(resolve, reject) {
      const scaledMs = Math.round(timeoutMs / simSpeed);
      const entry = {
        resolve: resolve,
        reject: reject,
        remainingMs: scaledMs,
        startedAt: Date.now(),
        timer: null
      };
      if (!simPaused) {
        entry.timer = setTimeout(function() {
          pending.delete(msgId);
          reject(new Error("Timeout waiting for response"));
        }, scaledMs);
      }

      pending.set(msgId, entry);
      window.parent.postMessage({
        __simDisplay: true,
        nodeId: NODE_ID,
        kind: "send",
        msgId: msgId,
        to: to,
        payload: payload
      }, "*");
    });
  };

  // Supports both Emit(payload) and Emit(to, payload).
  window.Emit = function(arg1, arg2) {
    const to = (typeof arg1 === "string" && arg2 !== undefined) ? arg1 : undefined;
    const payload = to !== undefined ? arg2 : arg1;
    const msgId = (crypto && crypto.randomUUID)
      ? crypto.randomUUID()
      : String(Date.now()) + "-" + Math.random();
    window.parent.postMessage({
      __simDisplay: true,
      nodeId: NODE_ID,
      kind: "emit",
      msgId: msgId,
      to: to,
      payload: payload
    }, "*");
  };

  window.Targets = function() {
    return targets.slice();
  };

  window.TargetInfo = function() {
    return targetInfo.map(function(t) { return Object.assign({}, t); });
  };

  window.onMessage = function(fn) {
    if (typeof fn === "function") listeners.push(fn);
  };

  window.LogLevel = Object.freeze({
    Info: "Info",
    Warning: "Warning",
    Error: "Error",
  });

  window.Log = function(data, level) {
    window.parent.postMessage({
      __simDisplay: true,
      nodeId: NODE_ID,
      kind: "log",
      level: level || "Info",
      data: data
    }, "*");
  };

  // Stream uncaught Display script errors & unhandled rejections to LogViewer (with line:col).
  // Subtract the injected bridgeScript line offset so line numbers match Monaco Editor.
  const HEADER_LINES = __HEADER_LINE_OFFSET__;
  window.addEventListener("error", function(event) {
    const err = event.error;
    const base = err && err.name && err.message
      ? err.name + ": " + err.message
      : (event.message || "Uncaught display error");
    const adjLine = event.lineno ? Math.max(1, event.lineno - HEADER_LINES) : 0;
    const loc = adjLine ? " (line " + adjLine + (event.colno ? ":" + event.colno : "") + ")" : "";
    window.Log(base + loc, "Error");
  });

  window.addEventListener("unhandledrejection", function(event) {
    const reason = event.reason;
    const base = reason && reason.name && reason.message
      ? reason.name + ": " + reason.message
      : String(reason);
    const stackMatch = reason && reason.stack ? String(reason.stack).match(/:(\\d+):(\\d+)/) : null;
    const adjLine = stackMatch ? Math.max(1, Number(stackMatch[1]) - HEADER_LINES) : 0;
    const loc = adjLine ? " (line " + adjLine + ":" + stackMatch[2] + ")" : "";
    window.Log("Unhandled rejection: " + base + loc, "Error");
  });

  const importCache = new Map();
  window.Import = function(specifier) {
    const trimmed = String(specifier || "").trim();
    if (!trimmed) return Promise.reject(new Error("Import() requires a package name"));
    const url = /^https?:\\/\\//i.test(trimmed) ? trimmed : "https://esm.sh/" + trimmed;
    if (importCache.has(url)) return importCache.get(url);
    const p = import(url).catch(function(err) {
      importCache.delete(url);
      throw new Error("Failed to import '" + trimmed + "': " + (err && err.message ? err.message : String(err)));
    });
    importCache.set(url, p);
    return p;
  };
})();
</script>`;

  const prefix = `<!doctype html><html><head><meta charset="utf-8" />${bridgeScript}</head><body>`;
  const headerLineOffset = prefix.split("\n").length - 1;
  return `${prefix.replace("__HEADER_LINE_OFFSET__", String(headerLineOffset))}${htmlCode}</body></html>`;
}

/**
 * Sandboxed iframe hosting a Display node's HTML + CSS + JS.
 */
export function DisplayFrame({
  nodeId,
  label,
  htmlCode,
  simRunKey = 0,
}: DisplayFrameProps) {
  const iframeRef = useRef<HTMLIFrameElement | null>(null);

  const srcDoc = useMemo(() => {
    // Seed Targets()/TargetInfo() synchronously so top-level <script> calls
    // see connected targets immediately, before iframe onLoad postMessage fires.
    const live = Engine.getDisplayTargets(nodeId);
    return buildDisplaySrcDoc(nodeId, htmlCode, live.targets, live.targetInfo);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nodeId, htmlCode, simRunKey]);

  useEffect(() => {
    // Forward outgoing postMessage calls from this iframe into SimulationEngine.
    const handleWindowMessage = (event: MessageEvent) => {
      if (event.source !== iframeRef.current?.contentWindow) return;
      const data = event.data as
        | {
            __simDisplay?: boolean;
            nodeId?: string;
            kind?: "send" | "emit" | "log";
            msgId?: string;
            to?: string;
            payload?: unknown;
            level?: LogLevelType;
            data?: unknown;
          }
        | undefined;

      if (!data || !data.__simDisplay || data.nodeId !== nodeId) return;

      if (data.kind === "log") {
        Engine.logFromDisplay(label, data.level ?? LogLevel.Info, data.data);
        return;
      }

      if ((data.kind === "send" || data.kind === "emit") && data.msgId) {
        const err = Engine.sendFromDisplay(
          nodeId,
          data.msgId,
          data.payload,
          data.to,
        );
        if (err && data.kind === "send") {
          // Immediately reject the iframe's Send() promise if not running or disconnected.
          iframeRef.current?.contentWindow?.postMessage(
            {
              __simDisplayHost: true,
              nodeId,
              kind: "reply",
              replyTo: data.msgId,
              error: err,
            },
            "*",
          );
        }
      }
    };

    window.addEventListener("message", handleWindowMessage);

    // Forward replies and pushed messages from SimulationEngine into the iframe.
    const unsubscribe = Engine.bus.on<SimMessage>(
      `display:${nodeId}`,
      (msg) => {
        if (msg.isReply && msg.replyTo) {
          iframeRef.current?.contentWindow?.postMessage(
            {
              __simDisplayHost: true,
              nodeId,
              kind: "reply",
              replyTo: msg.replyTo,
              payload: msg.payload,
              error: msg.error,
            },
            "*",
          );
        } else {
          iframeRef.current?.contentWindow?.postMessage(
            {
              __simDisplayHost: true,
              nodeId,
              kind: "push",
              payload: msg.payload,
            },
            "*",
          );
        }
      },
    );

    const unsubControl = Engine.bus.on<SimControlEvent>("control", (ctrl) => {
      iframeRef.current?.contentWindow?.postMessage(
        {
          __simDisplayHost: true,
          nodeId,
          kind: "control",
          paused: ctrl.paused,
          speed: ctrl.speed,
        },
        "*",
      );
    });

    const unsubTargets = Engine.bus.on<{
      targets: string[];
      targetInfo: TargetInfo[];
    }>(`display-targets:${nodeId}`, (live) => {
      iframeRef.current?.contentWindow?.postMessage(
        {
          __simDisplayHost: true,
          nodeId,
          kind: "targets",
          targets: live.targets,
          targetInfo: live.targetInfo,
        },
        "*",
      );
    });

    const unsubStatus = Engine.bus.on<boolean>("status", (isRunning) => {
      if (isRunning) {
        const live = Engine.getDisplayTargets(nodeId);
        iframeRef.current?.contentWindow?.postMessage(
          {
            __simDisplayHost: true,
            nodeId,
            kind: "targets",
            targets: live.targets,
            targetInfo: live.targetInfo,
          },
          "*",
        );
      }
    });

    return () => {
      window.removeEventListener("message", handleWindowMessage);
      unsubscribe();
      unsubControl();
      unsubTargets();
      unsubStatus();
    };
  }, [label, nodeId]);

  const syncControlToIframe = () => {
    const ctrl = Engine.getControlState();
    iframeRef.current?.contentWindow?.postMessage(
      {
        __simDisplayHost: true,
        nodeId,
        kind: "control",
        paused: ctrl.paused,
        speed: ctrl.speed,
      },
      "*",
    );
    const live = Engine.getDisplayTargets(nodeId);
    iframeRef.current?.contentWindow?.postMessage(
      {
        __simDisplayHost: true,
        nodeId,
        kind: "targets",
        targets: live.targets,
        targetInfo: live.targetInfo,
      },
      "*",
    );
  };

  return (
    <iframe
      key={simRunKey}
      ref={iframeRef}
      title={label}
      sandbox="allow-scripts allow-forms"
      srcDoc={srcDoc}
      onLoad={syncControlToIframe}
      className="w-full h-full border-0 bg-white rounded-b-lg"
    />
  );
}
