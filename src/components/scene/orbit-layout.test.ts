import { describe, expect, it } from "vitest";
import {
  LABEL_BOX,
  dampFactor,
  dampTuple3,
  dampValue,
  fitScaleForOrbit,
  moonOffset,
  orbitLayout,
  orbitRadiiRem,
  ringSegmentsFor,
  settleRingFlex,
  shouldRewriteRing,
  shouldRewriteRingGeometry,
  slotsOverlap,
} from "./orbit-layout";

describe("orbitLayout", () => {
  it("keeps five bodies on one ring at the plate's angles", () => {
    const slots = orbitLayout(5, 23, 11.5);
    expect(slots.every((s) => s.ring === 0)).toBe(true);
    expect(slots[0].x).toBeCloseTo(0, 6);
    expect(slots[0].z).toBeCloseTo(-11.5, 6);
    expect(slots[1].x).toBeCloseTo(23 * Math.cos(-Math.PI / 2 + (2 * Math.PI) / 5), 6);
  });

  it("points labels outward: above on the far half, below on the near half", () => {
    const slots = orbitLayout(5, 23, 11.5);
    expect(slots[0].labelAbove).toBe(true);
    expect(slots[2].labelAbove).toBe(false);
    expect(slots[3].labelAbove).toBe(false);
  });

  it("leaves no overlapping label boxes for a crowded orbit", () => {
    const slots = orbitLayout(22, 25, 12.5);
    for (let i = 0; i < slots.length; i++) {
      for (let j = i + 1; j < slots.length; j++) {
        expect(slotsOverlap(slots[i], slots[j])).toBe(false);
      }
    }
    expect(new Set(slots.map((s) => s.ring)).size).toBeGreaterThan(1);
    expect(LABEL_BOX.w).toBeGreaterThan(0);
  });
});

describe("moonOffset", () => {
  it("is deterministic and periodic", () => {
    const a = moonOffset(1, 3, 0, 2);
    const b = moonOffset(1, 3, 0, 2);
    expect(a).toEqual(b);
    const period = (Math.PI * 2) / (0.25 + 0.07 * 1);
    const c = moonOffset(1, 3, period, 2);
    expect(c[0]).toBeCloseTo(a[0], 6);
    expect(c[1]).toBeCloseTo(a[1], 6);
    expect(c[2]).toBeCloseTo(a[2], 6);
  });

  it("tilts the moon orbit vertically rather than mainly in depth", () => {
    const top = moonOffset(0, 4, Math.PI * 2, 2);
    expect(Math.abs(top[1])).toBeCloseTo(1.1, 6);
    expect(Math.abs(top[2])).toBeCloseTo(0.4, 6);
    expect(Math.abs(top[1]) / Math.abs(top[2])).toBeCloseTo(2.75, 6);
  });

  it("spreads moons around the planet and keeps them near the radius", () => {
    const m0 = moonOffset(0, 3, 0, 2);
    const m1 = moonOffset(1, 3, 0, 2);
    expect(m0).not.toEqual(m1);
    for (const m of [m0, m1]) {
      const d = Math.hypot(m[0], m[1], m[2]);
      expect(d).toBeGreaterThan(1);
      expect(d).toBeLessThanOrEqual(2.0001);
    }
  });
});

describe("orbitRadiiRem", () => {
  it("follows the stage width and caps at 25rem", () => {
    expect(orbitRadiiRem(900).rx).toBeCloseTo(900 / 32 - 4.5, 6);
    expect(orbitRadiiRem(900).ry).toBeCloseTo(orbitRadiiRem(900).rx * 0.62, 6);
    expect(orbitRadiiRem(2000).rx).toBe(25);
  });

  it("switches to the rounder orbit at exactly 34rem", () => {
    expect(orbitRadiiRem(544).ry / orbitRadiiRem(544).rx).toBeCloseTo(0.8, 6);
    expect(orbitRadiiRem(545).ry / orbitRadiiRem(545).rx).toBeCloseTo(0.62, 6);
  });

  it("rounds the orbit and floors the radius on narrow stages", () => {
    const narrow = orbitRadiiRem(358);
    expect(narrow.rx).toBeGreaterThanOrEqual(7);
    expect(narrow.ry / narrow.rx).toBeCloseTo(0.8, 6);
    expect(orbitRadiiRem(100).rx).toBe(7);
  });
});

describe("fitScaleForOrbit", () => {
  it("reserves the measured marker half-extent in screen space", () => {
    // 1000px stage, 100 world units wide: 10 px per world unit.
    // 200px marker margin = 20 world units; radius 42.5 -> (50 - 20) / 42.5.
    const scale = fitScaleForOrbit({
      viewportWidth: 100,
      stageWidth: 1000,
      radiusX: 42.5,
      marginPx: 200,
    });
    expect(scale).toBeCloseTo(30 / 42.5, 6);
  });

  it("clamps to the usable range and tolerates tiny stages", () => {
    expect(
      fitScaleForOrbit({ viewportWidth: 100, stageWidth: 1000, radiusX: 5, marginPx: 0 })
    ).toBe(1);
    expect(
      fitScaleForOrbit({ viewportWidth: 100, stageWidth: 1000, radiusX: 500, marginPx: 1000 })
    ).toBe(0.2);
    expect(
      fitScaleForOrbit({ viewportWidth: 100, stageWidth: 0, radiusX: 42.5, marginPx: 10 })
    ).toBeGreaterThan(0);
  });
});

describe("damped targets", () => {
  it("approaches the target monotonically without a frame-rate dependency", () => {
    const at60 = dampValue(0, 10, 6, 1 / 60);
    const at30 = dampValue(0, 10, 6, 1 / 30);
    expect(at60).toBeGreaterThan(0);
    expect(at60).toBeLessThan(at30);
    expect(at30).toBeLessThan(10);
    expect(dampValue(10, 10, 6, 1 / 60)).toBe(10);
    expect(dampFactor(6, 0)).toBe(0);
  });

  it("damps every component of a shared vector target", () => {
    const next = dampTuple3([0, 2, -2], [10, 4, 2], 6, 1 / 30);
    expect(next[0]).toBeGreaterThan(0);
    expect(next[1]).toBeGreaterThan(2);
    expect(next[2]).toBeGreaterThan(-2);
    expect(next[0]).toBeLessThan(10);
    expect(next[1]).toBeLessThan(4);
    expect(next[2]).toBeLessThan(2);
  });
});

describe("ring geometry updates", () => {
  it("settles the focus tail to exactly zero", () => {
    expect(settleRingFlex(0.0004)).toBe(0);
    expect(settleRingFlex(-0.0004)).toBe(0);
    expect(settleRingFlex(0.01)).toBe(0.01);
  });

  it("rewrites only when shape, radius, or a flexed angle changes", () => {
    const rest = { flex: 0, activeAngle: 0, radiusX: 12, radiusZ: 8 };
    expect(shouldRewriteRing(null, rest)).toBe(true);
    expect(shouldRewriteRing(rest, { ...rest })).toBe(false);
    expect(
      shouldRewriteRing(rest, { ...rest, activeAngle: 1.2 })
    ).toBe(false);
    expect(shouldRewriteRing(rest, { ...rest, radiusX: 13 })).toBe(true);
    expect(shouldRewriteRing(rest, { ...rest, flex: 0.2 })).toBe(true);
    const flexed = { flex: 0.2, activeAngle: 1.2, radiusX: 12, radiusZ: 8 };
    expect(
      shouldRewriteRing(flexed, { ...flexed, activeAngle: 2.1 })
    ).toBe(true);
    expect(shouldRewriteRing(flexed, { ...flexed })).toBe(false);
    expect(shouldRewriteRing(flexed, rest)).toBe(true);
  });

  it("rewrites the same ring shape when its geometry buffer is replaced", () => {
    const rest = { flex: 0, activeAngle: 0, radiusX: 12, radiusZ: 8 };
    const firstGeometry = { id: "full" };
    const replacementGeometry = { id: "lite" };
    const cached = { geometry: firstGeometry, shape: rest };

    expect(shouldRewriteRingGeometry(null, firstGeometry, rest)).toBe(true);
    expect(shouldRewriteRingGeometry(cached, firstGeometry, { ...rest })).toBe(
      false
    );
    expect(
      shouldRewriteRingGeometry(cached, replacementGeometry, { ...rest })
    ).toBe(true);
  });

  it("uses fewer ring segments for the lite tier", () => {
    expect(ringSegmentsFor("full")).toBe(160);
    expect(ringSegmentsFor("lite")).toBe(96);
  });
});
