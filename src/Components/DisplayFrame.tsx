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
function buildDisplaySrcDoc(nodeId: string, htmlCode: string): string {
  const safeId = JSON.stringify(nodeId);
  const bridgeScript = `<script>
(function() {
  const NODE_ID = ${safeId};
  const pending = new Map();
  const listeners = [];
  let simPaused = false;
  let simSpeed = 1;

  window.addEventListener("message", function(event) {
    const data = event.data;
    if (!data || data.__simDisplayHost !== true || data.nodeId !== NODE_ID) return;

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

  window.Send = function(payload, options) {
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
          reject(new Error("Timeout waiting for Client response"));
        }, scaledMs);
      }

      pending.set(msgId, entry);
      window.parent.postMessage({
        __simDisplay: true,
        nodeId: NODE_ID,
        kind: "send",
        msgId: msgId,
        payload: payload
      }, "*");
    });
  };

  window.Emit = function(payload) {
    const msgId = (crypto && crypto.randomUUID)
      ? crypto.randomUUID()
      : String(Date.now()) + "-" + Math.random();
    window.parent.postMessage({
      __simDisplay: true,
      nodeId: NODE_ID,
      kind: "emit",
      msgId: msgId,
      payload: payload
    }, "*");
  };

  window.onMessage = function(fn) {
    if (typeof fn === "function") listeners.push(fn);
  };

  window.Log = function(data, level) {
    window.parent.postMessage({
      __simDisplay: true,
      nodeId: NODE_ID,
      kind: "log",
      level: level || "Info",
      data: data
    }, "*");
  };
})();
</script>`;

  return `<!doctype html><html><head><meta charset="utf-8" />${bridgeScript}</head><body>${htmlCode}</body></html>`;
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

  const srcDoc = useMemo(
    () => buildDisplaySrcDoc(nodeId, htmlCode),
    [nodeId, htmlCode],
  );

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
            payload?: unknown;
            level?: LogLevelType;
            data?: unknown;
          }
        | undefined;

      if (!data || !data.__simDisplay || data.nodeId !== nodeId) return;

      if (data.kind === "log") {
        Engine.logFromDisplay(
          label,
          data.level ?? LogLevel.Info,
          data.data,
        );
        return;
      }

      if ((data.kind === "send" || data.kind === "emit") && data.msgId) {
        const err = Engine.sendFromDisplay(nodeId, data.msgId, data.payload);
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

    return () => {
      window.removeEventListener("message", handleWindowMessage);
      unsubscribe();
      unsubControl();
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
  };

  return (
    <iframe
      key={simRunKey}
      ref={iframeRef}
      title={label}
      sandbox="allow-scripts"
      srcDoc={srcDoc}
      onLoad={syncControlToIframe}
      className="w-full h-full border-0 bg-white rounded-b-lg"
    />
  );
}
