import { describe, expect, it } from "vitest";
import {
  overlapArea,
  placePreview,
  rectIntersects,
  stageVisibleBounds,
  type PreviewPlacementInput,
  type Rect,
} from "./preview-placement";

function rect(left: number, top: number, right: number, bottom: number): Rect {
  return { left, top, right, bottom };
}

function placedRect(input: PreviewPlacementInput): Rect {
  const placement = placePreview(input);
  return {
    left: placement.left,
    top: placement.top,
    right: placement.left + input.width,
    bottom: placement.top + input.height,
  };
}

const bounds = rect(0, 0, 1440, 1000);
const anchor = rect(1024, 450, 1171, 495);

describe("placePreview", () => {
  it("prefers the space above an unobstructed anchor", () => {
    const result = placePreview({
      anchor,
      obstacles: [],
      bounds,
      width: 416,
      height: 220,
    });

    expect(result.placement).toBe("above");
    expect(result.overlap).toBe(0);
    expect(result.top).toBe(230);
  });

  it("does not cover the invoking moon", () => {
    const input: PreviewPlacementInput = {
      anchor,
      obstacles: [],
      bounds,
      width: 416,
      height: 220,
    };
    const result = placePreview(input);
    const placed = placedRect(input);

    expect(result.overlap).toBe(0);
    expect(result.placement).toBe("above");
    expect(result.top).toBe(anchor.top - input.height);
    expect(rectIntersects(placed, anchor)).toBe(false);
  });

  it("moves below when another marker occupies the space above", () => {
    const result = placePreview({
      anchor,
      obstacles: [rect(960, 250, 1225, 310)],
      bounds,
      width: 416,
      height: 220,
    });

    expect(result.overlap).toBe(0);
    expect(result.placement).toBe("below");
    expect(result.top).toBe(anchor.bottom);
  });

  it("keeps a lower moon's preview off a moon above it", () => {
    // Geometry sampled from the production orbit: the lower moon's default
    // above placement covers the upper moon, and both side candidates also
    // intersect another marker. The old placement intercepted the upper moon.
    const input: PreviewPlacementInput = {
      anchor: rect(1024, 450, 1171, 495),
      obstacles: [
        rect(1063, 261, 1224, 306),
        rect(1026, 567, 1159, 612),
        rect(961, 508, 1112, 553),
      ],
      bounds,
      width: 416,
      height: 220,
    };

    const result = placePreview(input);
    const placed = placedRect(input);

    expect(result.placement).toBe("left");
    expect(rectIntersects(placed, input.obstacles[0])).toBe(false);
    // The preview stays beside the lower moon instead of teleporting away.
    expect(placed.right).toBe(input.anchor.left);
  });

  it("uses a free side before falling back to the grid", () => {
    const result = placePreview({
      anchor,
      obstacles: [
        rect(960, 250, 1225, 310),
        rect(1030, 495, 1225, 620),
      ],
      bounds,
      width: 416,
      height: 220,
    });

    expect(result.overlap).toBe(0);
    expect(result.placement).toBe("left");
  });

  it("keeps the preview inside the viewport bounds", () => {
    const input: PreviewPlacementInput = {
      anchor: rect(10, 10, 90, 55),
      obstacles: [],
      bounds,
      width: 416,
      height: 220,
    };
    const placed = placedRect(input);

    expect(placed.left).toBeGreaterThanOrEqual(bounds.left);
    expect(placed.top).toBeGreaterThanOrEqual(bounds.top);
    expect(placed.right).toBeLessThanOrEqual(bounds.right);
    expect(placed.bottom).toBeLessThanOrEqual(bounds.bottom);
  });

  it("keeps the invoking moon visible even when every candidate overlaps", () => {
    const input: PreviewPlacementInput = {
      anchor: rect(450, 190, 500, 235),
      obstacles: [rect(0, 112, 450, 312)],
      bounds: rect(0, 0, 500, 400),
      width: 400,
      height: 200,
    };

    const result = placePreview(input);
    const placed = placedRect(input);

    expect(result.overlap).toBeGreaterThan(0);
    expect(rectIntersects(placed, input.anchor)).toBe(false);
    expect(result.placement).toBe("left");
  });

  it("returns the least-overlapping position when no free space exists", () => {
    const result = placePreview({
      anchor,
      obstacles: [rect(0, 0, 1440, 1000)],
      bounds,
      width: 416,
      height: 220,
    });

    expect(result.overlap).toBeGreaterThan(0);
    expect(result.placement).not.toBe("grid");
  });
});

describe("stageVisibleBounds", () => {
  it("intersects stage-local bounds with the viewport and inset padding", () => {
    const bounds = stageVisibleBounds(
      rect(681, 167, 1287, 816),
      { width: 1300, height: 829 },
      8,
    );

    expect(bounds).toEqual(rect(8, 8, 598, 641));
  });

  it("clamps bounds when the stage extends beyond the viewport", () => {
    const bounds = stageVisibleBounds(
      rect(-40, -50, 760, 550),
      { width: 800, height: 600 },
      10,
    );

    expect(bounds).toEqual(rect(50, 60, 790, 590));
  });

  it("keeps previews inside a stage that clips the viewport bounds", () => {
    const clipped = stageVisibleBounds(
      rect(681, 167, 1287, 816),
      { width: 1300, height: 829 },
      8,
    );
    const input: PreviewPlacementInput = {
      anchor: rect(0, 300, 120, 345),
      obstacles: [],
      bounds: clipped,
      width: 352,
      height: 240,
    };

    const placed = placedRect(input);
    expect(placed.left).toBeGreaterThanOrEqual(clipped.left);
    expect(placed.top).toBeGreaterThanOrEqual(clipped.top);
    expect(placed.right).toBeLessThanOrEqual(clipped.right);
    expect(placed.bottom).toBeLessThanOrEqual(clipped.bottom);
  });
});

describe("overlap helpers", () => {
  it("measures intersection area and ignores edges that only touch", () => {
    expect(overlapArea(rect(0, 0, 10, 10), rect(5, 5, 15, 15))).toBe(25);
    expect(rectIntersects(rect(0, 0, 10, 10), rect(10, 0, 20, 10))).toBe(
      false,
    );
  });
});