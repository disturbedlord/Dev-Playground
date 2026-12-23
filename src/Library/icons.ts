/**
 * @file icons.ts
 * @description Shared library of common system-design icons and accent colors
 * used by the Inspector's icon picker, Custom components, and user-saved templates.
 */

import { createElement, type CSSProperties, type ReactElement } from "react";
import type { IconType } from "react-icons";
import { FiCloud, FiCpu, FiDatabase, FiHardDrive, FiMail, FiSearch, FiShield } from "react-icons/fi";
import { HiServer } from "react-icons/hi2";
import {
  MdAnalytics,
  MdCellTower,
  MdDevices,
  MdElectricBolt,
  MdMonitor,
  MdQueue,
  MdSpeed,
  MdWebhook,
} from "react-icons/md";
import { RiCodeSSlashLine } from "react-icons/ri";
import { SiRedis } from "react-icons/si";
import { TbArrowsSplit2, TbDatabaseShare, TbRoute, TbWorld } from "react-icons/tb";

/** Single entry in the system icon picker. */
export type SystemIconDef = {
  key: string;
  label: string;
  icon: IconType;
};

/**
 * Curated set of common backend / distributed-systems icons selectable for
 * any component in the Inspector header.
 */
export const SYSTEM_ICONS: SystemIconDef[] = [
  { key: "server", label: "Server", icon: HiServer },
  { key: "database", label: "Database", icon: FiDatabase },
  { key: "cache", label: "Cache / Redis", icon: SiRedis },
  { key: "loadBalancer", label: "Load Balancer", icon: TbArrowsSplit2 },
  { key: "apiGateway", label: "API Gateway", icon: TbRoute },
  { key: "messageQueue", label: "Queue", icon: MdQueue },
  { key: "pubSub", label: "Pub/Sub", icon: MdCellTower },
  { key: "shardedDb", label: "Sharded DB", icon: TbDatabaseShare },
  { key: "cdn", label: "CDN / Globe", icon: TbWorld },
  { key: "rateLimiter", label: "Rate Limiter", icon: MdSpeed },
  { key: "circuitBreaker", label: "Circuit Breaker", icon: MdElectricBolt },
  { key: "client", label: "Client / Device", icon: MdDevices },
  { key: "display", label: "Display / UI", icon: MdMonitor },
  { key: "cloud", label: "Cloud / Region", icon: FiCloud },
  { key: "auth", label: "Auth / Shield", icon: FiShield },
  { key: "storage", label: "Object Storage", icon: FiHardDrive },
  { key: "worker", label: "Worker / CPU", icon: FiCpu },
  { key: "search", label: "Search Engine", icon: FiSearch },
  { key: "analytics", label: "Analytics", icon: MdAnalytics },
  { key: "mail", label: "Email / Notify", icon: FiMail },
  { key: "webhook", label: "Webhook", icon: MdWebhook },
  { key: "custom", label: "Custom Code", icon: RiCodeSSlashLine },
];

/** Accent color swatches offered in the Inspector icon picker and Group boxes. */
export const ACCENT_COLORS: string[] = [
  "#2563EB", // Blue
  "#4F46E5", // Indigo
  "#7C3AED", // Purple
  "#059669", // Emerald
  "#0D9488", // Teal
  "#D97706", // Amber
  "#EA580C", // Orange
  "#DC2626", // Red
  "#E11D48", // Rose
  "#475569", // Slate
];

const ICON_LOOKUP = new Map<string, IconType>(
  SYSTEM_ICONS.map((entry) => [entry.key, entry.icon]),
);

/**
 * Resolve a serializable icon key to its react-icons component,
 * falling back to the generic Custom Code icon.
 */
export function getSystemIcon(key?: string): IconType {
  if (!key) return RiCodeSSlashLine;
  return ICON_LOOKUP.get(key) ?? RiCodeSSlashLine;
}

/**
 * Render a system icon element by key (or fallback IconType) without triggering
 * React's static-components lint rule.
 */
export function renderSystemIcon(
  key: string | undefined,
  fallback: IconType,
  props: { size?: number; style?: CSSProperties; className?: string },
): ReactElement {
  const IconComp = key ? getSystemIcon(key) : fallback;
  return createElement(IconComp, props);
}
