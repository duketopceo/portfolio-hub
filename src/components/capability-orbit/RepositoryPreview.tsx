"use client";

import Link from "next/link";
import {
  useLayoutEffect,
  useRef,
  type PointerEvent as ReactPointerEvent,
} from "react";
import type {
  CapabilityOrbitGroup,
  CapabilityOrbitRepository,
} from "@/lib/capability-orbit";
import { previewFocusKey, repositoryFocusKey } from "./orbit-interaction";
import {
  placePreview,
  stageVisibleBounds,
  type Rect,
} from "./preview-placement";
import { useMediaQuery } from "@/lib/use-media-query";
import styles from "./capability-orbit.module.css";

const VIEWPORT_PAD = 8;

/** Keep in sync with the compact preview breakpoint in capability-orbit.module.css. */
const COMPACT_PREVIEW_QUERY =
  "(max-width: 48rem), (orientation: landscape) and (max-height: 32rem) and (max-width: 60rem)";

/**
 * Stage-anchored, nonmodal repository preview. On narrow screens CSS turns it
 * into a bottom sheet. On desktop a rAF loop writes only the wrapper transform
 * (never React state), keeping the safe pointer corridor attached to the
 * invoking moon while the shared rig moves. Placement prefers a clear nearby
 * side and clamps to the visual viewport; the card body stays pointer-
 * transparent so an overlap can never intercept a marker click.
 */
export default function RepositoryPreview({
  group,
  moon,
  pinned,
  embedded = false,
  stageRef,
  previewId,
  onClose,
  onPointerEnter,
  onPointerLeave,
}: {
  group: CapabilityOrbitGroup;
  moon: CapabilityOrbitRepository;
  pinned: boolean;
  embedded?: boolean;
  stageRef?: React.RefObject<HTMLElement | null>;
  previewId: string;
  onClose: (slug: string) => void;
  onPointerEnter?: (groupId: string, slug: string) => void;
  onPointerLeave?: (toMoon: boolean) => void;
}) {
  const positionRef = useRef<HTMLDivElement | null>(null);
  const narrow = useMediaQuery(COMPACT_PREVIEW_QUERY);

  // Place before paint and immediately on mount. A preview left at the
  // positioner's default origin for one frame can cover the invoking moon and
  // intercept the click that should pin it.
  useLayoutEffect(() => {
    const element = positionRef.current;
    if (!element) return;
    if (embedded || narrow) {
      // The desktop rAF positioner writes an inline transform. Clear it when
      // the same preview becomes the narrow fixed bottom sheet.
      element.style.transform = "";
      return;
    }
    if (!stageRef) return;

    let raf = 0;
    let lastGeometry = "";
    const place = () => {
      const stage = stageRef.current;
      const node = positionRef.current;
      if (!stage || !node) {
        raf = window.requestAnimationFrame(place);
        return;
      }
      const focusKey = repositoryFocusKey(moon.slug);
      const anchor = stage.querySelector<HTMLElement>(
        `[data-focus-key="${focusKey}"]`
      );
      if (anchor) {
        const anchorRect = anchor.getBoundingClientRect();
        const hostRect = stage.getBoundingClientRect();
        const toStageRect = (rect: DOMRect): Rect => ({
          left: rect.left - hostRect.left,
          top: rect.top - hostRect.top,
          right: rect.right - hostRect.left,
          bottom: rect.bottom - hostRect.top,
        });
        const obstacles = [
          ...stage.querySelectorAll<HTMLElement>("[data-marker-anchor]"),
        ]
          .filter(
            (marker) =>
              marker.dataset.markerAnchor !== focusKey &&
              !marker.hidden &&
              marker.getClientRects().length > 0
          )
          .map((marker) => toStageRect(marker.getBoundingClientRect()));
        const width = node.offsetWidth;
        const height = node.offsetHeight;
        const anchorRectInStage = toStageRect(anchorRect);
        const bounds = stageVisibleBounds(
          {
            left: hostRect.left,
            top: hostRect.top,
            right: hostRect.right,
            bottom: hostRect.bottom,
          },
          { width: window.innerWidth, height: window.innerHeight },
          VIEWPORT_PAD
        );
        // The orbit keeps damping after a group opens. Reuse the last placement
        // while geometry is stable instead of running collision search at full
        // frame rate; a changed marker, anchor, or visible stage invalidates
        // the signature, including after scrolling moves the stage viewport.
        const geometry = [
          anchorRectInStage,
          ...obstacles,
        ]
          .map((rect) =>
            [rect.left, rect.top, rect.right, rect.bottom]
              .map(Math.round)
              .join(",")
          )
          .join("|");
        const signature = `${geometry}|${width}x${height}|${Math.round(bounds.left)},${Math.round(bounds.top)},${Math.round(bounds.right)},${Math.round(bounds.bottom)}|${window.innerWidth}x${window.innerHeight}`;
        if (signature === lastGeometry) {
          raf = window.requestAnimationFrame(place);
          return;
        }
        lastGeometry = signature;

        const placement = placePreview({
          anchor: anchorRectInStage,
          obstacles,
          bounds,
          width,
          height,
        });

        node.style.transform = `translate3d(${Math.round(placement.left)}px, ${Math.round(placement.top)}px, 0)`;
      }
      raf = window.requestAnimationFrame(place);
    };
    place();
    return () => window.cancelAnimationFrame(raf);
  }, [embedded, moon.slug, narrow, stageRef]);

  const handlePointerEnter = () => onPointerEnter?.(group.id, moon.slug);
  const handlePointerLeave = (event: ReactPointerEvent<HTMLDivElement>) => {
    const target = event.relatedTarget;
    const toMoon =
      target instanceof Element &&
      target.closest("[data-orbit-moon]") !== null;
    onPointerLeave?.(toMoon);
  };

  return (
    <div
      ref={positionRef}
      id={previewId}
      className={embedded ? styles.previewEmbedded : styles.previewPositioner}
      data-repository-preview=""
      data-preview-pinned={pinned ? "true" : undefined}
      role="dialog"
      aria-modal="false"
      aria-label={`${moon.displayName} repository preview`}
      onPointerEnter={handlePointerEnter}
      onPointerLeave={handlePointerLeave}
    >
      <div className={styles.previewCard}>
        <div className={styles.previewHeader}>
          <div className={styles.previewHeading}>
            <p className={styles.previewGroup}>
              {group.label}
              <span aria-hidden="true"> · </span>
              <span>{group.count} repositories</span>
            </p>
            <h3 className={styles.previewTitle}>{moon.displayName}</h3>
          </div>
          <button
            type="button"
            className={styles.closeButton}
            onClick={() => onClose(moon.slug)}
          >
            Close
          </button>
        </div>

        <p className={styles.previewOutcome}>{moon.outcome}</p>
        {moon.private ? (
          <p className={styles.privateNote}>Private source</p>
        ) : null}

        <div className={styles.previewActions}>
          {moon.actions.map((action, index) => {
            const focusKey =
              index === 0 ? previewFocusKey(moon.slug) : undefined;
            const className = styles.previewAction;
            const analytics =
              action.kind === "dossier"
                ? {
                    "data-umami-event": "moon-open",
                    "data-umami-event-slug": moon.slug,
                    "data-umami-event-group": group.id,
                  }
                : {};
            if (action.href.startsWith("/")) {
              return (
                <Link
                  key={`${action.kind}:${action.href}`}
                  href={action.href}
                  prefetch={false}
                  className={className}
                  data-focus-key={focusKey}
                  {...analytics}
                >
                  {action.label}
                </Link>
              );
            }
            return (
              <a
                key={`${action.kind}:${action.href}`}
                href={action.href}
                className={className}
                data-focus-key={focusKey}
                {...analytics}
                target="_blank"
                rel="noopener noreferrer"
              >
                {action.label}
              </a>
            );
          })}
          <Link
            href={group.registry.href}
            prefetch={false}
            className={styles.previewRegistry}
          >
            {group.registry.label}
          </Link>
        </div>
      </div>
    </div>
  );
}

/** Stable id shared by the marker's aria-controls and the preview. */
export const CAPABILITY_PREVIEW_ID = "capability-repository-preview";

/** Stable id for the active group's moon list. */
export function moonListId(groupId: string): string {
  return `capability-moons-${groupId}`;
}