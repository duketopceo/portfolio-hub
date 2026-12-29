import type { WebGLTier } from "@/lib/webgl-probe";
import { shouldSkipScene } from "@/lib/render-capability";

/**
 * "static": the server-rendered SVG plate only.
 * "live": the WebGL starfield.
 */
export type CosmosMode = "static" | "live";

/**
 * Navigator rendition. "static" creates no canvas; "lite" runs the navigator
 * with reduced detail; "full" is reserved for known capable memory.
 */
export type NavigatorMode = "static" | "lite" | "full";

export type CosmosOverride = "live" | "static" | null;

/** `?cosmos=live|static` QA override; anything else is ignored. */
export function parseCosmosOverride(search: string): CosmosOverride {
  const v = new URLSearchParams(search).get("cosmos");
  return v === "live" || v === "static" ? v : null;
}

/**
 * `?cosmos-tier=pin` QA override: hold the live scene at full quality and
 * skip the frame-rate monitor, so tests on software GL are not stepped down.
 */
export function parseTierPin(search: string): boolean {
  return new URLSearchParams(search).get("cosmos-tier") === "pin";
}

export interface CosmosModeInput {
  reducedMotion: boolean;
  webgl: WebGLTier;
  saveData: boolean;
  deviceMemory?: number;
  override?: CosmosOverride;
}

/** Known memory above 4 GB is the only full/live capability tier. */
function hasKnownCapableMemory(deviceMemory: number | undefined): boolean {
  return deviceMemory !== undefined && deviceMemory > 4;
}

/**
 * Decide the background starfield rendition. Reduced motion, no WebGL, a
 * software rasteriser, Save-Data, memory at or below 2 GB, memory above 2 GB
 * through 4 GB, and unavailable `deviceMemory` all use the static plate. Only
 * known memory above 4 GB keeps the live starfield.
 *
 * The override can always force "static". It can force "live" for QA only
 * when the hard canvas gates pass and memory is known capable; it cannot
 * promote unknown or low memory into the full tier.
 */
export function pickCosmosMode(input: CosmosModeInput): CosmosMode {
  const { reducedMotion, webgl, saveData, deviceMemory, override } = input;
  if (override === "static") return "static";
  if (reducedMotion || webgl === "none") return "static";
  if (shouldSkipScene({ saveData, deviceMemory, webgl })) return "static";
  if (override === "live") {
    // QA may force a software-GL starfield, but not an unknown/low-memory one.
    return hasKnownCapableMemory(deviceMemory) ? "live" : "static";
  }
  if (webgl === "software") return "static";
  return hasKnownCapableMemory(deviceMemory) ? "live" : "static";
}

/**
 * Decide whether the capability navigator gets a canvas and at what detail.
 *
 * - Hard no-canvas gates: reduced motion, Save-Data, no WebGL, memory <= 2 GB.
 * - Lite: software GL, known memory above 2 GB through 4 GB, or unknown memory.
 * - Full: known memory above 4 GB only.
 *
 * There is no runtime quality-upgrade or thermal-pressure coordinator; this
 * is a deterministic startup decision. The host separately owns the
 * first-frame timeout and any fallback after a renderer failure.
 */
export function pickNavigatorMode(input: CosmosModeInput): NavigatorMode {
  const { reducedMotion, webgl, saveData, deviceMemory, override } = input;
  if (override === "static") return "static";
  if (reducedMotion || webgl === "none") return "static";
  if (shouldSkipScene({ saveData, deviceMemory, webgl })) return "static";
  if (!hasKnownCapableMemory(deviceMemory)) return "lite";
  if (webgl === "software" && override !== "live") return "lite";
  return "full";
}
