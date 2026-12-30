/**
 * Renderer capability checks for the homepage 3D scenes.
 *
 * The contour shader is per-pixel work; on a software rasteriser it burns CPU
 * and inflates main-thread time, so the scenes stay line-art there.
 */

const SOFTWARE_RENDERER = /llvmpipe|swiftshader|software|microsoft basic render driver/i;

/**
 * True when the WebGL renderer string identifies a real GPU. Software
 * rasterisers (llvmpipe, SwiftShader, anything calling itself "software")
 * and an unidentifiable renderer both return false.
 */
export function shouldUseShader(renderer: string | null | undefined): boolean {
  if (!renderer) return false;
  return !SOFTWARE_RENDERER.test(renderer);
}

// Kept separate from SOFTWARE_RENDERER on purpose: this one never treats a
// missing or unfamiliar string as software. Keep the shared names in sync.
const NAMED_SOFTWARE_RENDERER = /llvmpipe|swiftshader|softpipe/i;

/**
 * True only for a renderer string that names a known CPU rasteriser. Unlike
 * {@link shouldUseShader}, a missing or unfamiliar string (Apple, Adreno, a
 * browser hiding the renderer) is NOT software: the live background starts
 * and its frame-rate measurement decides whether to step down.
 */
export function isNamedSoftwareRenderer(renderer: string | null | undefined): boolean {
  return !!renderer && NAMED_SOFTWARE_RENDERER.test(renderer);
}

/** Unmasked renderer string from a live WebGL context, or null. */
export function readRendererString(
  gl: WebGLRenderingContext | WebGL2RenderingContext | null | undefined
): string | null {
  if (!gl) return null;
  try {
    const info = gl.getExtension("WEBGL_debug_renderer_info");
    const value = info
      ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL)
      : gl.getParameter(gl.RENDERER);
    return typeof value === "string" ? value : null;
  } catch {
    return null;
  }
}

export interface FramePolicy {
  frameloop: "always" | "demand" | "never";
  dpr: [number, number] | number;
  antialias: boolean;
  /** Drive a throttled invalidate loop (software rasteriser, on screen). */
  throttle: boolean;
}

/**
 * Canvas frame policy: paused off screen; on a software rasteriser demand
 * frames with DPR 1, no antialiasing and a throttled invalidate loop.
 */
export function framePolicy(opts: {
  /** On screen AND the tab is visible. */
  inView: boolean;
  software: boolean;
  dpr: [number, number];
}): FramePolicy {
  const { inView, software, dpr } = opts;
  return {
    frameloop: !inView ? "never" : software ? "demand" : "always",
    dpr: software ? 1 : dpr,
    antialias: !software,
    throttle: software && inView,
  };
}

export type PlanetQualityTier = "lite" | "full";

/**
 * Maximum canvas pixel density per detail tier. The stage is the largest
 * persistent canvas on the page, so cap its drawing buffer rather than letting
 * a 3x phone or 2x desktop multiply fragment work by 4-9x. Lite stops at CSS
 * resolution; full keeps a small supersample for hairlines on desktop screens.
 */
export function sceneDprCap(quality: PlanetQualityTier): [number, number] {
  return quality === "full" ? [1, 1.25] : [1, 1];
}

/**
 * Detail tier for the lit planet bodies. Phones and low-memory devices get
 * "lite": coarser sphere meshes, no ring shadow on the planet, a lower DPR
 * cap. Unknown memory is treated conservatively as lite; only a known
 * `deviceMemory` above 4 GB may select "full".
 */
export function planetQuality(opts: {
  coarsePointer: boolean;
  deviceMemory?: number;
}): PlanetQualityTier {
  const knownCapableMemory =
    opts.deviceMemory !== undefined && opts.deviceMemory > 4;
  return opts.coarsePointer || !knownCapableMemory ? "lite" : "full";
}

/** Chromium-only `navigator.deviceMemory` (GB, coarse), else undefined. */
export function readDeviceMemory(): number | undefined {
  if (typeof navigator === "undefined") return undefined;
  const v = (navigator as Navigator & { deviceMemory?: number }).deviceMemory;
  return typeof v === "number" ? v : undefined;
}

export interface SceneSkipInput {
  saveData: boolean;
  deviceMemory?: number;
  /** Result of the one-time WebGL probe. */
  webgl?: "gpu" | "software" | "none";
  /** Explicit availability flag for hosts that probe WebGL themselves. */
  webglAvailable?: boolean;
  /** Host-owned first-frame watchdog result. */
  firstFrameTimedOut?: boolean;
}

/**
 * True when the visitor should get the static fallback instead of a scene
 * canvas at all. This is the hard gate: Save-Data, a device reporting 2 GB or
 * less, no usable WebGL context, or a host-managed first-frame timeout. The
 * host owns the timeout and the fallback decision; this function only makes
 * the combined policy deterministic and testable.
 */
export function shouldSkipScene(opts: SceneSkipInput): boolean {
  if (opts.saveData) return true;
  if (opts.deviceMemory !== undefined && opts.deviceMemory <= 2) return true;
  if (opts.webgl === "none" || opts.webglAvailable === false) return true;
  return opts.firstFrameTimedOut === true;
}
