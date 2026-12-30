"use client";

import {
  useRef,
  type KeyboardEvent,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent,
} from "react";
import type { CapabilityId } from "@/data/capability-meta";
import type {
  CapabilityOrbitGroup,
  CapabilityOrbitRepository,
} from "@/lib/capability-orbit";
import {
  groupFocusKey,
  repositoryFocusKey,
  type OrbitPinSource,
} from "./orbit-interaction";
import { useFitScaleMarker } from "@/components/scene/scene-rig";
import styles from "./capability-orbit.module.css";

/**
 * DOM markers keep keyboard, screen-reader, and touch control of the
 * navigator (KTD4). Pointer hover and 3D body clicks start on the rendered
 * planet/moon meshes; labels stay clickable and focusable as accessible
 * fallbacks without acting as hover boxes.
 *
 * Markers live inside the same R3F anchor groups as their planet/moon, so the
 * canvas and the interactive DOM share one damped transform. They portal into
 * SceneFrame's sibling overlay, outside the aria-hidden canvas.
 */

/** Pointer fields shared by R3F mesh events and DOM fallback controls. */
export interface CapabilityPointerSample {
  clientX: number;
  clientY: number;
  pointerType: string;
}

export interface CapabilityMarkerHandlers {
  onGroupPointerEnter: (
    groupId: CapabilityId,
    event: CapabilityPointerSample,
  ) => void;
  onGroupFocus: (groupId: CapabilityId) => void;
  onGroupActivate: (groupId: CapabilityId, source: OrbitPinSource) => void;
  onGroupKeyDown: (groupId: CapabilityId, key: string) => void;
  onMoonPointerEnter: (
    groupId: CapabilityId,
    slug: string,
    event: CapabilityPointerSample,
  ) => void;
  onMoonPointerLeave: (toPreview: boolean) => void;
  onMoonFocus: (groupId: CapabilityId, slug: string) => void;
  onMoonActivate: (
    groupId: CapabilityId,
    slug: string,
    source: OrbitPinSource,
  ) => void;
}

const TOUCH_TAP_MAX_MS = 800;
const TOUCH_TAP_MAX_TRAVEL_PX = 12;
const SYNTHETIC_CLICK_SUPPRESSION_MS = 800;

// A touch tap can be retargeted by the browser after the tapped group expands.
// Share the suppression window across every marker so that synthetic click
// cannot activate a newly mounted moon under the touch point.
let markerTouchClickSuppressedUntil = 0;

/**
 * Touch browsers retarget a click to the nearest common ancestor when a
 * moving marker changes between pointerdown and pointerup. Activate from the
 * captured pointerup instead, then suppress the follow-up click so a tap pins
 * exactly once. Keyboard-generated clicks still use the wrapper handler.
 */
function useMarkerActivation(onActivate: (source: OrbitPinSource) => void) {
  const touchStartRef = useRef<{
    id: number;
    x: number;
    y: number;
    at: number;
  } | null>(null);
  const suppressClickUntilRef = useRef(0);

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerType !== "touch") {
      markerTouchClickSuppressedUntil = 0;
      return;
    }
    // Pointer capture keeps pointerup on this marker while the orbit moves.
    // Prevent the compatibility mouse/focus defaults that would otherwise move
    // focus (and open a transient preview) on a newly revealed moon.
    event.preventDefault();
    markerTouchClickSuppressedUntil =
      Date.now() + SYNTHETIC_CLICK_SUPPRESSION_MS;
    suppressClickUntilRef.current = markerTouchClickSuppressedUntil;
    touchStartRef.current = {
      id: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      at: Date.now(),
    };
    event.currentTarget.setPointerCapture?.(event.pointerId);
  };

  const onPointerUp = (event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerType !== "touch") return;
    const start = touchStartRef.current;
    touchStartRef.current = null;
    markerTouchClickSuppressedUntil =
      Date.now() + SYNTHETIC_CLICK_SUPPRESSION_MS;
    suppressClickUntilRef.current = markerTouchClickSuppressedUntil;
    if (!start || start.id !== event.pointerId) return;
    if (event.currentTarget.hasPointerCapture?.(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
    const travel = Math.hypot(event.clientX - start.x, event.clientY - start.y);
    if (
      Date.now() - start.at > TOUCH_TAP_MAX_MS ||
      travel > TOUCH_TAP_MAX_TRAVEL_PX
    ) {
      return;
    }
    onActivate("pointer");
  };

  const onPointerCancel = () => {
    touchStartRef.current = null;
  };

  const onClick = (event: ReactMouseEvent<HTMLDivElement>) => {
    if (event.detail === 0) {
      onActivate("keyboard");
      return;
    }
    if (
      Date.now() < suppressClickUntilRef.current ||
      Date.now() < markerTouchClickSuppressedUntil
    ) {
      return;
    }
    onActivate("pointer");
  };

  return { onPointerDown, onPointerUp, onPointerCancel, onClick };
}

export function CapabilityGroupMarker({
  group,
  interactive,
  expanded,
  roving,
  dimmed = false,
  below = false,
  moonListId,
  registerMarker,
  handlers,
}: {
  group: CapabilityOrbitGroup;
  interactive: boolean;
  expanded: boolean;
  roving: boolean;
  dimmed?: boolean;
  below?: boolean;
  moonListId: string;
  registerMarker?: (element: HTMLDivElement | null) => void;
  handlers: CapabilityMarkerHandlers;
}) {
  const ref = useRef<HTMLButtonElement | null>(null);
  useFitScaleMarker(ref);
  const activation = useMarkerActivation((source) =>
    handlers.onGroupActivate(group.id, source),
  );

  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (
      event.key === "ArrowRight" ||
      event.key === "ArrowDown" ||
      event.key === "ArrowLeft" ||
      event.key === "ArrowUp" ||
      event.key === "Home" ||
      event.key === "End"
    ) {
      event.preventDefault();
      handlers.onGroupKeyDown(group.id, event.key);
      return;
    }
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      handlers.onGroupActivate(group.id, "keyboard");
    }
  };

  const markerClassName = [
    styles.marker,
    below ? styles.markerBelow : null,
    dimmed ? styles.markerDimmed : null,
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <div
      ref={registerMarker}
      className={markerClassName}
      data-marker-anchor={groupFocusKey(group.id)}
      data-marker-dimmed={dimmed ? "true" : undefined}
      hidden={!interactive}
      inert={!interactive}
      {...activation}
    >
      <button
        ref={ref}
        type="button"
        className={styles.groupMarker}
        data-orbit-group={group.id}
        data-focus-key={groupFocusKey(group.id)}
        data-umami-event="group-select"
        data-umami-event-group={group.id}
        tabIndex={roving ? 0 : -1}
        aria-expanded={expanded}
        aria-controls={expanded ? moonListId : undefined}
        // Labels are click/keyboard fallbacks. Hover belongs to the rendered
        // planet mesh, so the pill never acts as an invisible hover box.
        onFocus={() => handlers.onGroupFocus(group.id)}
        onKeyDown={onKeyDown}
      >
        <span className={styles.groupFull}>{group.label}</span>
        <span className={styles.groupShort}>{group.short}</span>
        <span className={styles.groupCount} aria-hidden="true">
          {group.count}
        </span>
      </button>
    </div>
  );
}

export function CapabilityMoonMarker({
  groupId,
  moon,
  interactive,
  expanded,
  previewId,
  handlers,
}: {
  groupId: CapabilityId;
  moon: CapabilityOrbitRepository;
  interactive: boolean;
  expanded: boolean;
  previewId: string;
  handlers: CapabilityMarkerHandlers;
}) {
  const ref = useRef<HTMLButtonElement | null>(null);
  useFitScaleMarker(ref);
  const activation = useMarkerActivation((source) =>
    handlers.onMoonActivate(groupId, moon.slug, source),
  );

  return (
    <div
      className={styles.marker}
      data-marker-anchor={repositoryFocusKey(moon.slug)}
      hidden={!interactive}
      inert={!interactive}
      {...activation}
    >
      <button
        ref={ref}
        type="button"
        className={styles.moonMarker}
        data-orbit-moon={moon.slug}
        data-focus-key={repositoryFocusKey(moon.slug)}
        data-umami-event="preview-open"
        data-umami-event-slug={moon.slug}
        data-umami-event-group={groupId}
        aria-haspopup="dialog"
        aria-expanded={expanded}
        aria-controls={expanded ? previewId : undefined}
        // Hover/popups are driven by the moon mesh; the pill keeps click,
        // touch, and keyboard activation.
        onFocus={() => handlers.onMoonFocus(groupId, moon.slug)}
        onKeyDown={(event) => {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            handlers.onMoonActivate(groupId, moon.slug, "keyboard");
          }
        }}
      >
        <span className={styles.moonPill}>
          <span className={styles.moonName}>{moon.displayName}</span>
          {moon.pinned ? (
            <span className={styles.moonPinned}>Flagship</span>
          ) : null}
        </span>
      </button>
    </div>
  );
}
