/**
 * @file uid.ts
 * @description Safe UUID v4 generator that works in both Secure Contexts
 * (HTTPS / localhost) and non-secure HTTP deployments where `crypto.randomUUID`
 * is unavailable.
 */

/**
 * Generate a unique UUID v4 string using `crypto.randomUUID()` when available,
 * falling back to `Math.random()` on plain HTTP origins.
 */
export function uid(): string {
  if (
    typeof crypto !== "undefined" &&
    typeof crypto.randomUUID === "function"
  ) {
    return crypto.randomUUID();
  }
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}
