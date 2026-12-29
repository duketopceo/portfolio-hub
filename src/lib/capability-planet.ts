import type { CapabilityId } from "@/data/capability-meta";
import { COSMOS_PALETTE } from "@/lib/palette";
import { mixHex } from "@/lib/planet-spec";
import type { SceneBodyVisual } from "@/lib/scene-visual";

/**
 * The seven capability planets are authored here, one bespoke body each.
 *
 * They are not derived from any repository moon: a capability planet is the
 * group's fixed landmark, so its surface, palette, size, tilt and rings never
 * change when projects come or go. Every colour is mixed from COSMOS_PALETTE
 * (neutrals, amber, ember) so the canvas keeps the black/white/amber identity.
 *
 * Surface grammar:
 *  - evals-routing      scan     engraved graticule and sweep meridian
 *  - retrieval-memory   gas      warm banded giant with two pale rings
 *  - agents-computer-use circuit ember traces and nodes on black
 *  - desktop-devtools   plates   riveted hull panels with bright seams
 *  - platforms-web      terrain  darkened oceans, warm continents, ice caps
 *  - mobile-apps        ice      white fractured shell
 *  - hardware-sim       cratered dusty body with a thin metal ring
 */

const { night, starlight, tint, heat, ember, slate } = COSMOS_PALETTE;

function planet(
  visual: Omit<SceneBodyVisual, "shape" | "color"> & {
    shape?: SceneBodyVisual["shape"];
    color?: string;
  },
): SceneBodyVisual {
  return {
    shape: visual.shape ?? "sphere",
    color: visual.color ?? tint,
    ...visual,
  };
}

export const CAPABILITY_PLANETS: Record<CapabilityId, SceneBodyVisual> = {
  "evals-routing": planet({
    surface: "scan",
    palette: [
      mixHex(night, slate, 0.1),
      mixHex(slate, night, 0.45),
      heat,
    ],
    seed: 31,
    tilt: 9,
    rotationSpeed: 0.07,
    atmosphere: { strength: 0.16, color: mixHex(heat, starlight, 0.55) },
    size: "md",
    rings: [],
  }),
  "retrieval-memory": planet({
    surface: "gas",
    palette: [mixHex(tint, night, 0.82), mixHex(tint, night, 0.45), tint],
    seed: 47,
    tilt: 18,
    rotationSpeed: 0.05,
    atmosphere: { strength: 0.24, color: tint },
    size: "lg",
    rings: [
      {
        color: tint,
        opacity: 0.34,
        tilt: -14,
        inner: 1.36,
        outer: 1.74,
        bands: 3,
      },
      {
        color: mixHex(tint, night, 0.3),
        opacity: 0.18,
        tilt: 14,
        inner: 1.84,
        outer: 2,
        bands: 2,
      },
    ],
  }),
  "agents-computer-use": planet({
    surface: "circuit",
    palette: [
      mixHex(night, starlight, 0.04),
      mixHex(slate, night, 0.55),
      ember,
    ],
    seed: 53,
    tilt: -7,
    rotationSpeed: -0.06,
    atmosphere: { strength: 0.14, color: mixHex(ember, slate, 0.5) },
    size: "md",
    rings: [],
  }),
  "desktop-devtools": planet({
    surface: "plates",
    palette: [night, mixHex(slate, night, 0.55), tint],
    seed: 19,
    tilt: 22,
    rotationSpeed: 0.05,
    atmosphere: { strength: 0.1, color: tint },
    size: "sm",
    rings: [],
  }),
  "platforms-web": planet({
    surface: "terrain",
    palette: [
      mixHex(night, starlight, 0.02),
      mixHex(slate, night, 0.25),
      mixHex(heat, starlight, 0.25),
    ],
    seed: 71,
    tilt: -18,
    rotationSpeed: 0.04,
    atmosphere: { strength: 0.3, color: mixHex(tint, heat, 0.2) },
    size: "lg",
    rings: [],
  }),
  "mobile-apps": planet({
    surface: "ice",
    palette: [mixHex(tint, night, 0.9), mixHex(tint, night, 0.35), starlight],
    seed: 11,
    tilt: 31,
    rotationSpeed: 0.08,
    atmosphere: { strength: 0.38, color: starlight },
    size: "sm",
    rings: [],
  }),
  "hardware-sim": planet({
    surface: "cratered",
    palette: [mixHex(night, starlight, 0.05), mixHex(slate, night, 0.3), mixHex(slate, tint, 0.5)],
    seed: 89,
    tilt: -24,
    rotationSpeed: -0.045,
    atmosphere: { strength: 0, color: slate },
    size: "md",
    rings: [
      {
        color: mixHex(slate, starlight, 0.35),
        opacity: 0.22,
        tilt: 28,
        inner: 1.42,
        outer: 1.66,
        bands: 3,
      },
    ],
  }),
};
