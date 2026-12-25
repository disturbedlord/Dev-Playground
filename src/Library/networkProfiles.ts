/**
 * @file networkProfiles.ts
 * @description Real-world network presets (LAN, Wi-Fi, 5G, 4G LTE, 3G, Satellite)
 * selectable on any edge to simulate realistic latency, jitter, and packet loss.
 */

/** Preset network characteristics applied to a directed edge. */
export type NetworkProfile = {
  id: string;
  label: string;
  extraLatencyMs: number;
  jitterMs: number;
  dropRate: number;
  /** SVG strokeDasharray applied to the edge line (undefined = solid). */
  strokeDasharray?: string;
  /** Subtle edge tint color when this profile is active. */
  color: string;
};

/**
 * Curated real-world network profiles shown in EdgeInspectorPopover.
 */
export const NETWORK_PROFILES: NetworkProfile[] = [
  {
    id: "lan",
    label: "LAN",
    extraLatencyMs: 0,
    jitterMs: 0,
    dropRate: 0,
    color: "#64748B",
  },
  {
    id: "wifi",
    label: "Wi-Fi",
    extraLatencyMs: 25,
    jitterMs: 10,
    dropRate: 1,
    strokeDasharray: "6 4",
    color: "#0284C7",
  },
  {
    id: "5g",
    label: "5G",
    extraLatencyMs: 35,
    jitterMs: 15,
    dropRate: 1,
    strokeDasharray: "6 4",
    color: "#7C3AED",
  },
  {
    id: "4g",
    label: "4G",
    extraLatencyMs: 80,
    jitterMs: 30,
    dropRate: 2,
    strokeDasharray: "5 5",
    color: "#D97706",
  },
  {
    id: "3g",
    label: "3G",
    extraLatencyMs: 300,
    jitterMs: 100,
    dropRate: 5,
    strokeDasharray: "2 4",
    color: "#EA580C",
  },
  {
    id: "satellite",
    label: "Satellite",
    extraLatencyMs: 600,
    jitterMs: 120,
    dropRate: 3,
    strokeDasharray: "10 6",
    color: "#DC2626",
  },
];

/** Look up a network profile by ID. */
export function getNetworkProfile(id?: string): NetworkProfile | undefined {
  if (!id) return undefined;
  return NETWORK_PROFILES.find((p) => p.id === id);
}
