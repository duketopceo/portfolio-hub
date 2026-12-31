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
  /** Visible non-invoking marker bounds in stage coordinates. */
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

const GRID_STEP = 64;
// A clear placement is useful only while the card stays reachable from its
// moon. Beyond this radius the direct, least-occluding side is better.
const MAX_CLEAR_DISTANCE = 160;

/**
 * Visible part of a clipping stage in stage-local coordinates. A preview
 * positioned outside this box is clipped by the stage even when it fits the
 * viewport, so placement bounds must be the intersection of both.
 */
export function stageVisibleBounds(
  stage: Rect,
  viewport: { width: number; height: number },
  pad: number,
): Rect {
  const left = Math.max(0, -stage.left) + pad;
  const top = Math.max(0, -stage.top) + pad;
  const right = Math.max(
    left,
    Math.min(stage.right - stage.left, viewport.width - stage.left) - pad,
  );
  const bottom = Math.max(
    top,
    Math.min(stage.bottom - stage.top, viewport.height - stage.top) - pad,
  );
  return { left, top, right, bottom };
}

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

function score(
  left: number,
  top: number,
  input: PreviewPlacementInput,
): number {
  const candidate = toRect(left, top, input.width, input.height);
  // Touching a marker is allowed: the preview body is pointer-transparent, so
  // only actual visual overlap matters. Keeping the card near its moon is more
  // important than finding a distant patch of empty space.
  return input.obstacles.reduce(
    (total, obstacle) => total + overlapArea(candidate, obstacle),
    overlapArea(candidate, input.anchor),
  );
}

/**
 * Places the preview near its invoking moon with the least marker occlusion.
 *
 * Candidate sides are tried first. Edge-derived and grid positions can improve
 * the result only while they stay close enough to preserve the hover path.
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
  let bestWithoutAnchor: PreviewPlacementResult | null = null;
  for (const candidate of candidates) {
    const overlap = score(candidate.left, candidate.top, input);
    const result = { ...candidate, overlap };
    if (!best || overlap < best.overlap) {
      best = result;
    }
    const candidateRect = toRect(
      candidate.left,
      candidate.top,
      input.width,
      input.height,
    );
    if (
      !rectIntersects(candidateRect, input.anchor) &&
      (!bestWithoutAnchor || overlap < bestWithoutAnchor.overlap)
    ) {
      bestWithoutAnchor = result;
    }
    if (overlap === 0) break;
  }
  if (best && best.overlap === 0) return best;

  const anchorX = (anchor.left + anchor.right) / 2;
  const anchorY = (anchor.top + anchor.bottom) / 2;
  let nearest: PreviewPlacementResult | null = null;
  let nearestDistance = Number.POSITIVE_INFINITY;

  const considerFallback = (left: number, top: number) => {
    const clampedLeft = clamp(left, minLeft, maxLeft);
    const clampedTop = clamp(top, minTop, maxTop);
    const overlap = score(clampedLeft, clampedTop, input);
    if (overlap !== 0) return;
    const centerX = clampedLeft + width / 2;
    const centerY = clampedTop + height / 2;
    const distance = (centerX - anchorX) ** 2 + (centerY - anchorY) ** 2;
    if (
      distance <= MAX_CLEAR_DISTANCE ** 2 &&
      distance < nearestDistance
    ) {
      nearest = {
        left: clampedLeft,
        top: clampedTop,
        overlap,
        placement: "grid",
      };
      nearestDistance = distance;
    }
  };

  // Obstacle edges often admit a clear placement that a coarse grid misses.
  // Try the edge-derived cross product before the bounded grid scan.
  const edgeLefts = new Set<number>([minLeft, maxLeft]);
  const edgeTops = new Set<number>([minTop, maxTop]);
  for (const obstacle of input.obstacles) {
    edgeLefts.add(clamp(obstacle.left - width, minLeft, maxLeft));
    edgeLefts.add(clamp(obstacle.right, minLeft, maxLeft));
    edgeTops.add(clamp(obstacle.top - height, minTop, maxTop));
    edgeTops.add(clamp(obstacle.bottom, minTop, maxTop));
  }
  for (const top of edgeTops) {
    for (const left of edgeLefts) {
      considerFallback(left, top);
    }
  }
  for (let top = minTop; top <= maxTop; top += GRID_STEP) {
    for (let left = minLeft; left <= maxLeft; left += GRID_STEP) {
      considerFallback(left, top);
    }
  }

  return (
    nearest ??
    bestWithoutAnchor ??
    best ?? { left: minLeft, top: minTop, overlap: 0, placement: "grid" }
  );
}
