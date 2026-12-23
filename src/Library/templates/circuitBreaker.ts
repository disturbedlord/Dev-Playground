/**
 * @file circuitBreaker.ts
 * @description Built-in Circuit Breaker template (Closed -> Open -> Half-Open).
 */

import { MdElectricBolt } from "react-icons/md";
import type { Template } from "../types";

/**
 * Circuit Breaker template that trips OPEN after consecutive downstream
 * failures (such as a killed node), fast-fails callers during cooldown,
 * and probes with a HALF-OPEN request before closing again.
 */
export const circuitBreakerTemplate: Template = {
  id: "circuitBreaker",
  name: "Circuit Breaker",
  description: "Closed -> Open -> Half-Open protection against dead backends",
  icon: MdElectricBolt,
  color: "#E11D48",
  builtIn: true,
  configSchema: [
    {
      key: "failureThreshold",
      label: "Failure threshold",
      type: "number",
      default: 3,
      help: "Consecutive errors before tripping OPEN",
    },
    {
      key: "cooldownMs",
      label: "Open cooldown (ms)",
      type: "number",
      default: 5000,
      help: "How long to stay OPEN before probing HALF-OPEN",
    },
  ],
  code: `// ============================================================
// CIRCUIT BREAKER (Closed -> Open -> Half-Open)
// Real world: Resilience4j / Envoy preventing cascading failures
//             when a downstream service is down or overloaded.
// This sketch:
//   - CLOSED:    sends to downstream; counts consecutive errors.
//                Trips OPEN once failures >= failureThreshold.
//   - OPEN:      immediately responds { status: 503, circuit: "OPEN" }
//                without hitting the dead backend.
//   - HALF-OPEN: after cooldownMs, lets 1 probe request through.
//                Success -> CLOSED; failure -> OPEN again.
// ============================================================

const threshold = Math.max(1, Number(config.failureThreshold) || 3);
const cooldownMs = Math.max(500, Number(config.cooldownMs) || 5000);

let circuit = "CLOSED";
let failures = 0;
let openedAt = 0;

while (true) {
  const msg = await Receive();
  const targets = Targets();

  if (targets.length === 0) {
    Respond(msg, { status: 503, error: "No downstream target" });
    continue;
  }

  // Transition from OPEN -> HALF-OPEN once cooldown has elapsed.
  if (circuit === "OPEN") {
    if (Date.now() - openedAt >= cooldownMs) {
      circuit = "HALF-OPEN";
      Log("Circuit -> HALF-OPEN (sending probe)", LogLevel.Warning);
    } else {
      Respond(msg, { status: 503, circuit: "OPEN", error: "Circuit open" });
      continue;
    }
  }

  try {
    const res = await Send(targets[0], msg.payload, { timeoutMs: 3000 });
    if (circuit === "HALF-OPEN") {
      Log("Probe succeeded -> Circuit CLOSED");
    }
    circuit = "CLOSED";
    failures = 0;
    Respond(msg, res);
  } catch (err) {
    failures += 1;
    Log(\`Downstream failed (\${failures}/\${threshold}): \${err.message}\`, LogLevel.Warning);

    if (circuit === "HALF-OPEN" || failures >= threshold) {
      circuit = "OPEN";
      openedAt = Date.now();
      Log(\`Circuit TRIPPED OPEN for \${cooldownMs}ms\`, LogLevel.Error);
    }
    Respond(msg, { status: 503, circuit, error: err.message });
  }
}
`,
};
