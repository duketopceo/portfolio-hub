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
import { useMediaQuery } from "@/lib/use-media-query";
import styles from "./capability-orbit.module.css";

const VIEWPORT_PAD = 8;

/**
 * Stage-anchored, nonmodal repository preview. On narrow screens CSS turns it
 * into a bottom sheet. On desktop a rAF loop writes only the wrapper transform
 * (never React state), keeping the safe pointer corridor attached to the
 * invoking moon while the shared rig moves. Collision handling flips above or
 * below the moon and clamps to the visual viewport.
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
  const narrow = useMediaQuery("(max-width: 48rem)");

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
    const place = () => {
      const stage = stageRef.current;
      const node = positionRef.current;
      if (!stage || !node) {
        raf = window.requestAnimationFrame(place);
        return;
      }
      const anchor = stage.querySelector<HTMLElement>(
        `[data-focus-key="${repositoryFocusKey(moon.slug)}"]`
      );
      if (anchor) {
        const anchorRect = anchor.getBoundingClientRect();
        const hostRect = stage.getBoundingClientRect();
        const width = node.offsetWidth;
        const height = node.offsetHeight;
        const minLeft = VIEWPORT_PAD - hostRect.left;
        const maxLeft =
          window.innerWidth - VIEWPORT_PAD - hostRect.left - width;
        const minTop = VIEWPORT_PAD - hostRect.top;
        const maxTop =
          window.innerHeight - VIEWPORT_PAD - hostRect.top - height;

        let left = anchorRect.left - hostRect.left + anchorRect.width / 2 - width / 2;
        let top = anchorRect.top - hostRect.top - height;
        // Above by default; flip below when the viewport has no room.
        if (top < minTop) top = anchorRect.bottom - hostRect.top;
        if (top > maxTop) top = Math.max(minTop, maxTop);
        left = Math.min(Math.max(left, minLeft), Math.max(minLeft, maxLeft));
        top = Math.min(Math.max(top, minTop), Math.max(minTop, maxTop));

        node.style.transform = `translate3d(${Math.round(left)}px, ${Math.round(top)}px, 0)`;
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
        {moon.tagline && moon.tagline !== moon.outcome ? (
          <p className={styles.previewTagline}>{moon.tagline}</p>
        ) : null}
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