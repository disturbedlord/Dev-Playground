/**
 * @file apiGateway.ts
 * @description Built-in API Gateway template that routes requests by matching
 * `payload.path` (or `payload.key`) against downstream edge labels via `TargetInfo()`.
 */

import { TbRoute } from "react-icons/tb";
import type { Template } from "../types";

/**
 * API Gateway template routing traffic to services based on edge labels
 * (e.g. "/users", "/orders") with a fallback to the first connected target.
 */
export const apiGatewayTemplate: Template = {
  id: "apiGateway",
  name: "API Gateway",
  description: "Routes requests by edge label prefix (e.g. /users, /orders)",
  icon: TbRoute,
  color: "#4F46E5",
  builtIn: true,
  configSchema: [
    {
      key: "defaultFallback",
      label: "Fallback to first target",
      type: "boolean",
      default: true,
      help: "If no edge label matches, forward to the first target instead of 404",
    },
  ],
  code: `// ============================================================
// API GATEWAY (Path / Prefix Router)
// Real world: Kong / AWS API Gateway / Envoy routing incoming
//             requests to microservices based on URL path.
// This sketch: reads TargetInfo() to inspect each outgoing
//              edge's label (e.g. "/users", "/orders"). Matches
//              payload.path (or payload.key) against edgeLabel
//              and calls Forward() to the matching service.
// ============================================================

while (true) {
  const msg = await Receive();
  const routes = TargetInfo();

  if (routes.length === 0) {
    Log("No downstream services connected!", LogLevel.Warning);
    Respond(msg, { status: 503, error: "No routes configured" });
    continue;
  }

  const req = msg.payload || {};
  const routeKey = String(req.path ?? req.key ?? "");

  // Find the first edge whose label is a prefix of routeKey (or exact match).
  const match = routes.find(
    (r) => r.edgeLabel && routeKey.startsWith(r.edgeLabel),
  );

  if (match) {
    Forward(msg, match.id);
  } else if (config.defaultFallback) {
    Forward(msg, routes[0].id);
  } else {
    Log(\`404 No route matched '\${routeKey}'\`, LogLevel.Warning);
    Respond(msg, { status: 404, error: \`No route for \${routeKey}\` });
  }
}
`,
};
