/**
 * @file userTemplates.ts
 * @description localStorage CRUD for user-saved custom templates ("Save as template").
 *
 * Because React icon components cannot be JSON-serialized, user templates store
 * an `iconKey` string that maps back to a react-icons component on load.
 */

import type { ParamDef } from "../Types/design";
import { uid } from "../utils/uid";
import { getSystemIcon } from "./icons";
import type { Template } from "./types";

const USER_TEMPLATES_KEY = "userTemplates.v1";

/** Serializable shape stored in localStorage under `userTemplates.v1`. */
type StoredUserTemplate = {
  id: string;
  name: string;
  description: string;
  code: string;
  configSchema: ParamDef[];
  color: string;
  iconKey: string;
};

/**
 * Load all user-saved templates from localStorage and hydrate their icons.
 */
export function loadUserTemplates(): Template[] {
  try {
    const raw = localStorage.getItem(USER_TEMPLATES_KEY);
    if (!raw) return [];
    const list = JSON.parse(raw) as StoredUserTemplate[];
    if (!Array.isArray(list)) return [];

    return list.map((item) => ({
      id: item.id,
      name: item.name,
      description: item.description || "User-saved template",
      icon: getSystemIcon(item.iconKey),
      color: item.color || "#475569",
      configSchema: item.configSchema ?? [],
      code: item.code ?? "",
      builtIn: false,
    }));
  } catch (err) {
    console.error("Failed to load user templates:", err);
    return [];
  }
}

/**
 * Save a new user template to localStorage and return the hydrated Template.
 */
export function saveUserTemplate(input: {
  name: string;
  description?: string;
  code: string;
  configSchema: ParamDef[];
  color: string;
  iconKey: string;
}): Template {
  const existing = readRawUserTemplates();
  const stored: StoredUserTemplate = {
    id: `user-${uid()}`,
    name: input.name.trim(),
    description: input.description?.trim() || "Custom saved template",
    code: input.code,
    configSchema: input.configSchema,
    color: input.color,
    iconKey: input.iconKey || "custom",
  };

  existing.push(stored);
  localStorage.setItem(USER_TEMPLATES_KEY, JSON.stringify(existing));

  return {
    ...stored,
    icon: getSystemIcon(stored.iconKey),
    builtIn: false,
  };
}

/**
 * Delete a user-saved template by its ID.
 */
export function deleteUserTemplate(id: string): void {
  const remaining = readRawUserTemplates().filter((t) => t.id !== id);
  localStorage.setItem(USER_TEMPLATES_KEY, JSON.stringify(remaining));
}

function readRawUserTemplates(): StoredUserTemplate[] {
  try {
    const raw = localStorage.getItem(USER_TEMPLATES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as StoredUserTemplate[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}
