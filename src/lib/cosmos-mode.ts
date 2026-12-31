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

type CapabilityTier = "static" | "lite" | "full";

/**
 * One deterministic startup tier for both WebGL surfaces (KTD6).
 *
 * - Hard no-canvas gates: reduced motion, Save-Data, no WebGL, memory <= 2 GB.
 * - Lite: software GL, known memory above 2 GB through 4 GB, or unknown memory.
 * - Full: known memory above 4 GB only. QA `?cosmos=live` may opt software GL
 *   into the full tier, but cannot bypass a hard gate or unknown/low memory.
 *
 * There is no runtime quality-upgrade or thermal-pressure coordinator; this
 * is a deterministic startup decision. The host separately owns the
 * first-frame timeout and any fallback after a renderer failure.
 */
function pickCapabilityTier(input: CosmosModeInput): CapabilityTier {
  const { reducedMotion, webgl, saveData, deviceMemory, override } = input;
  if (override === "static") return "static";
  if (reducedMotion || webgl === "none") return "static";
  if (shouldSkipScene({ saveData, deviceMemory, webgl })) return "static";
  if (!hasKnownCapableMemory(deviceMemory)) return "lite";
  if (webgl === "software" && override !== "live") return "lite";
  return "full";
}

/**
 * Decide the background starfield rendition from the same tier as the
 * navigator. The starfield is live only when the navigator is full; lite or
 * absent navigator modes always keep the static plate (KTD6).
 */
export function pickCosmosMode(input: CosmosModeInput): CosmosMode {
  return pickCapabilityTier(input) === "full" ? "live" : "static";
}

/**
 * Decide whether the capability navigator gets a canvas and at what detail.
 * Shares `pickCapabilityTier` with the starfield so the two modes cannot
 * drift into a live background beside a lite/static navigator.
 */
export function pickNavigatorMode(input: CosmosModeInput): NavigatorMode {
  return pickCapabilityTier(input);
}
