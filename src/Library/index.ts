/**
 * @file index.ts
 * @description Registry of all built-in templates plus lookup helper
 * that searches built-in templates first, then user-saved templates,
 * and falls back to the Custom template.
 */

import { apiGatewayTemplate } from "./templates/apiGateway";
import { cacheTemplate } from "./templates/cache";
import { cdnTemplate } from "./templates/cdn";
import { circuitBreakerTemplate } from "./templates/circuitBreaker";
import { clientTemplate } from "./templates/client";
import { customTemplate } from "./templates/custom";
import { databaseTemplate } from "./templates/database";
import { displayTemplate } from "./templates/display";
import { loadBalancerTemplate } from "./templates/loadBalancer";
import { messageQueueTemplate } from "./templates/messageQueue";
import { pubSubTemplate } from "./templates/pubSub";
import { rateLimiterTemplate } from "./templates/rateLimiter";
import { serverTemplate } from "./templates/server";
import { shardedDbTemplate } from "./templates/shardedDb";
import type { Template } from "./types";
import { loadUserTemplates } from "./userTemplates";

/**
 * Ordered list of all built-in templates displayed in the Library panel.
 */
export const builtInTemplates: Template[] = [
  displayTemplate,
  clientTemplate,
  apiGatewayTemplate,
  loadBalancerTemplate,
  circuitBreakerTemplate,
  rateLimiterTemplate,
  serverTemplate,
  cacheTemplate,
  cdnTemplate,
  shardedDbTemplate,
  databaseTemplate,
  messageQueueTemplate,
  pubSubTemplate,
  customTemplate,
];

/**
 * Look up a template by ID across built-in and user-saved templates.
 * Falls back to `customTemplate` if the ID is unknown or was deleted.
 */
export function getTemplate(id: string): Template {
  const builtIn = builtInTemplates.find((t) => t.id === id);
  if (builtIn) return builtIn;

  const user = loadUserTemplates().find((t) => t.id === id);
  if (user) return user;

  return customTemplate;
}
