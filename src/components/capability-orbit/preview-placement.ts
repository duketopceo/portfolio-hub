export interface Rect {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export type PreviewPlacement =
  | "above"
  | "below"
  | "left"
  | "right"
  | "above-start"
  | "above-end"
  | "below-start"
  | "below-end"
  | "grid";

export interface PreviewPlacementInput {
  /** Invoking moon bounds in stage coordinates. */
  anchor: Rect;
  /** Visible marker bounds in stage coordinates, excluding the invoking moon. */
  obstacles: readonly Rect[];
  /** Visible stage bounds in stage coordinates. */
  bounds: Rect;
  width: number;
  height: number;
}

export interface PreviewPlacementResult {
  left: number;
  top: number;
  overlap: number;
  placement: PreviewPlacement;
}

const CLEARANCE = 4;
const GRID_STEP = 24;

export function overlapArea(a: Rect, b: Rect): number {
  const width = Math.max(
    0,
    Math.min(a.right, b.right) - Math.max(a.left, b.left),
  );
  const height = Math.max(
    0,
    Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top),
  );
  return width * height;
}

export function rectIntersects(a: Rect, b: Rect): boolean {
  return overlapArea(a, b) > 0;
}

function toRect(left: number, top: number, width: number, height: number): Rect {
  return { left, top, right: left + width, bottom: top + height };
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), Math.max(min, max));
}

function inflate(rect: Rect, amount: number): Rect {
  return {
    left: rect.left - amount,
    top: rect.top - amount,
    right: rect.right + amount,
    bottom: rect.bottom + amount,
  };
}

function score(
  left: number,
  top: number,
  input: PreviewPlacementInput,
): number {
  const candidate = toRect(left, top, input.width, input.height);
  return input.obstacles.reduce(
    (total, obstacle) =>
      total + overlapArea(candidate, inflate(obstacle, CLEARANCE)),
    0,
  );
}

/**
 * Places the preview near its invoking moon without covering another marker.
 *
 * A preview can otherwise sit between the pointer and a different moon above
 * it, making that moon unclickable. Candidate sides are tried first; a bounded
 * grid search handles cases where every side is occupied by another marker.
 * Coordinates are stage-local so the caller can write one transform.
 */
export function placePreview(
  input: PreviewPlacementInput,
): PreviewPlacementResult {
  const { anchor, bounds, width, height } = input;
  const minLeft = bounds.left;
  const maxLeft = bounds.right - width;
  const minTop = bounds.top;
  const maxTop = bounds.bottom - height;
  const anchorCenterX = (anchor.left + anchor.right) / 2;
  const anchorCenterY = (anchor.top + anchor.bottom) / 2;
  const horizontal = clamp(anchorCenterX - width / 2, minLeft, maxLeft);
  const vertical = clamp(anchorCenterY - height / 2, minTop, maxTop);

  const candidates: Array<{
    left: number;
    top: number;
    placement: PreviewPlacement;
  }> = [
    {
      left: horizontal,
      top: clamp(anchor.top - height, minTop, maxTop),
      placement: "above",
    },
    {
      left: horizontal,
      top: clamp(anchor.bottom, minTop, maxTop),
      placement: "below",
    },
    {
      left: clamp(anchor.right, minLeft, maxLeft),
      top: vertical,
      placement: "right",
    },
    {
      left: clamp(anchor.left - width, minLeft, maxLeft),
      top: vertical,
      placement: "left",
    },
    {
      left: clamp(anchor.left, minLeft, maxLeft),
      top: clamp(anchor.top - height, minTop, maxTop),
      placement: "above-start",
    },
    {
      left: clamp(anchor.right - width, minLeft, maxLeft),
      top: clamp(anchor.top - height, minTop, maxTop),
      placement: "above-end",
    },
    {
      left: clamp(anchor.left, minLeft, maxLeft),
      top: clamp(anchor.bottom, minTop, maxTop),
      placement: "below-start",
    },
    {
      left: clamp(anchor.right - width, minLeft, maxLeft),
      top: clamp(anchor.bottom, minTop, maxTop),
      placement: "below-end",
    },
  ];

  let best: PreviewPlacementResult | null = null;
  for (const candidate of candidates) {
    const overlap = score(candidate.left, candidate.top, input);
    if (!best || overlap < best.overlap) {
      best = { ...candidate, overlap };
    }
    if (overlap === 0) break;
  }
  if (best && best.overlap === 0) return best;

  const anchorX = (anchor.left + anchor.right) / 2;
  const anchorY = (anchor.top + anchor.bottom) / 2;
  let nearest: PreviewPlacementResult | null = null;
  let nearestDistance = Number.POSITIVE_INFINITY;

  for (let top = minTop; top <= maxTop; top += GRID_STEP) {
    for (let left = minLeft; left <= maxLeft; left += GRID_STEP) {
      const overlap = score(left, top, input);
      if (overlap !== 0) continue;
      const centerX = left + width / 2;
      const centerY = top + height / 2;
      const distance = (centerX - anchorX) ** 2 + (centerY - anchorY) ** 2;
      if (distance < nearestDistance) {
        nearest = { left, top, overlap, placement: "grid" };
        nearestDistance = distance;
      }
    }
  }

  return nearest ?? best ?? { left: minLeft, top: minTop, overlap: 0, placement: "grid" };
}