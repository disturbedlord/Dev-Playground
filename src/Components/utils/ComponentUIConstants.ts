/**
 * @file ComponentUIConstants.ts
 * @description Shared UI sizing constants and LogLevel badge color mappings.
 */

/** Default dimensions (px) applied to newly created canvas nodes. */
export const CustomComponentDimensions = {
  width: 160,
  height: 72,
};

/** Tailwind background utility classes keyed by LogLevel. */
export const LogColors = {
  Error: "bg-[#FE5E60]",
  Warning: "bg-[#FFCC4A]",
  Info: "bg-[#3B7EE6]",
} as const;
