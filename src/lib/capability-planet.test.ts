import { describe, expect, it } from "vitest";
import { CAPABILITY_IDS } from "@/data/capability-meta";
import { CAPABILITY_PLANETS } from "@/lib/capability-planet";
import { COSMOS_PALETTE } from "@/lib/palette";
import { PLANET_SURFACES, SPEC_LIMITS } from "@/lib/planet-spec";
import { sceneBodyVisualSchema } from "@/lib/scene-visual";

const entries = CAPABILITY_IDS.map((id) => [id, CAPABILITY_PLANETS[id]] as const);

function rgb(hex: string): [number, number, number] {
  return [
    parseInt(hex.slice(1, 3), 16),
    parseInt(hex.slice(3, 5), 16),
    parseInt(hex.slice(5, 7), 16),
  ];
}

describe("capability planets", () => {
  it("defines exactly one planet per capability id", () => {
    expect(Object.keys(CAPABILITY_PLANETS).sort()).toEqual([...CAPABILITY_IDS].sort());
  });

  it("parses every planet against the shared visual contract", () => {
    for (const [id, planet] of entries) {
      expect(sceneBodyVisualSchema.safeParse(planet).success, id).toBe(true);
      expect(planet.shape, id).toBe("sphere");
    }
  });

  it("gives every planet a bespoke surface, never two alike", () => {
    const surfaces = entries.map(([, planet]) => planet.surface);
    expect(new Set(surfaces).size).toBe(CAPABILITY_IDS.length);
    for (const [id, planet] of entries) {
      expect(PLANET_SURFACES, id).toContain(planet.surface);
    }
    for (const surface of ["scan", "circuit", "plates"]) {
      expect(surfaces).toContain(surface);
    }
  });

  it("gives every planet its own seed and keeps tilt/rotation inside spec limits", () => {
    const seeds = entries.map(([, planet]) => planet.seed);
    expect(new Set(seeds).size).toBe(CAPABILITY_IDS.length);
    for (const [id, planet] of entries) {
      expect(Math.abs(planet.tilt), id).toBeLessThanOrEqual(SPEC_LIMITS.tilt[1]);
      expect(Math.abs(planet.rotationSpeed), id).toBeLessThanOrEqual(
        SPEC_LIMITS.rotationSpeed[1],
      );
      expect(planet.atmosphere.strength, id).toBeGreaterThanOrEqual(
        SPEC_LIMITS.atmosphere[0],
      );
      expect(planet.atmosphere.strength, id).toBeLessThanOrEqual(
        SPEC_LIMITS.atmosphere[1],
      );
    }
  });

  it("keeps every colour warm or neutral, drawn from the site palette family", () => {
    for (const [id, planet] of entries) {
      const colors = [
        ...planet.palette,
        planet.color,
        planet.atmosphere.color,
        ...planet.rings.map((ring) => ring.color),
      ];
      for (const color of colors) {
        const [r, g, b] = rgb(color);
        // No cool hue: red is the strongest channel, blue the weakest.
        expect(r, `${id} ${color}`).toBeGreaterThanOrEqual(g);
        expect(g, `${id} ${color}`).toBeGreaterThanOrEqual(b);
      }
    }
    const palette = new Set<string>(Object.values(COSMOS_PALETTE));
    for (const [id, planet] of entries) {
      expect(palette.has(planet.color), id).toBe(true);
    }
  });

  it("keeps rings inside the renderer's limits", () => {
    for (const [id, planet] of entries) {
      expect(planet.rings.length, id).toBeLessThanOrEqual(2);
      for (const ring of planet.rings) {
        expect(ring.inner, id).toBeGreaterThanOrEqual(SPEC_LIMITS.ringInner[0]);
        expect(ring.inner, id).toBeLessThanOrEqual(SPEC_LIMITS.ringInner[1]);
        expect(ring.outer, id).toBeGreaterThanOrEqual(SPEC_LIMITS.ringOuter[0]);
        expect(ring.outer, id).toBeLessThanOrEqual(SPEC_LIMITS.ringOuter[1]);
        expect(ring.outer, id).toBeGreaterThan(ring.inner);
        expect(ring.bands, id).toBeGreaterThanOrEqual(SPEC_LIMITS.ringBands[0]);
        expect(ring.bands, id).toBeLessThanOrEqual(SPEC_LIMITS.ringBands[1]);
        expect(ring.opacity, id).toBeGreaterThan(0);
        expect(ring.opacity, id).toBeLessThanOrEqual(1);
      }
    }
  });

  it("mixes sizes instead of cloning one body seven times", () => {
    const sizes = new Set(entries.map(([, planet]) => planet.size));
    expect(sizes.size).toBeGreaterThanOrEqual(3);
  });
});
