/**
 * @file types.ts
 * @description Type definition for a component template in the Library.
 *
 * Templates are starter blueprints: dragging or clicking one copies its code,
 * config schema, and defaults into a normal, fully editable canvas node.
 */

import type { IconType } from "react-icons";
import type { ParamDef } from "../Types/design";

/**
 * Blueprint for a reusable system component (built-in or user-saved).
 */
export type Template = {
  /** Unique template identifier (e.g. "loadBalancer" or "user-<uuid>"). */
  id: string;
  /** Short display name shown in the Library panel. */
  name: string;
  /** One-line summary of what this component simulates. */
  description: string;
  /** React-icons component rendered on the node and in the Library card. */
  icon: IconType;
  /** Accent hex color used for the node header badge and icon tint. */
  color: string;
  /** Configurable parameters exposed in the Inspector's Config tab. */
  configSchema: ParamDef[];
  /** Starter JavaScript code copied into the node when created. */
  code: string;
  /** True for repo-bundled templates; false for user-saved localStorage templates. */
  builtIn: boolean;
};
