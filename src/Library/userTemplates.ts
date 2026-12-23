/**
 * @file userTemplates.ts
 * @description localStorage CRUD for user-saved custom templates ("Save as template").
 *
 * Because React icon components cannot be JSON-serialized, user templates store
 * an `iconKey` string that maps back to a react-icons component on load.
 */

import type { IconType } from "react-icons";
import { FiDatabase } from "react-icons/fi";
import { HiServer } from "react-icons/hi2";
import {
  MdCellTower,
  MdDevices,
  MdElectricBolt,
  MdMonitor,
  MdQueue,
  MdSpeed,
} from "react-icons/md";
import { RiCodeSSlashLine } from "react-icons/ri";
import { SiRedis } from "react-icons/si";
import {
  TbArrowsSplit2,
  TbDatabaseShare,
  TbRoute,
  TbWorld,
} from "react-icons/tb";
import type { ParamDef } from "../Types/design";
import type { Template } from "./types";

const USER_TEMPLATES_KEY = "userTemplates.v1";

/** Map of serializable icon keys to react-icons components. */
const ICON_MAP: Record<string, IconType> = {
  display: MdMonitor,
  client: MdDevices,
  apiGateway: TbRoute,
  loadBalancer: TbArrowsSplit2,
  circuitBreaker: MdElectricBolt,
  server: HiServer,
  shardedDb: TbDatabaseShare,
  database: FiDatabase,
  cache: SiRedis,
  messageQueue: MdQueue,
  pubSub: MdCellTower,
  rateLimiter: MdSpeed,
  cdn: TbWorld,
  custom: RiCodeSSlashLine,
};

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
      icon: ICON_MAP[item.iconKey] ?? RiCodeSSlashLine,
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
    id: `user-${crypto.randomUUID()}`,
    name: input.name.trim(),
    description: input.description?.trim() || "Custom saved template",
    code: input.code,
    configSchema: input.configSchema,
    color: input.color,
    iconKey: input.iconKey in ICON_MAP ? input.iconKey : "custom",
  };

  existing.push(stored);
  localStorage.setItem(USER_TEMPLATES_KEY, JSON.stringify(existing));

  return {
    ...stored,
    icon: ICON_MAP[stored.iconKey] ?? RiCodeSSlashLine,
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
