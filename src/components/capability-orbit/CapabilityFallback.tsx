"use client";

import Link from "next/link";
import type { CapabilityId } from "@/data/capability-meta";
import type {
  CapabilityOrbitGroup,
  CapabilityOrbitRepository,
} from "@/lib/capability-orbit";
import type { OrbitDerivedView } from "./orbit-interaction";
import {
  groupFocusKey,
  previewFocusKey,
  repositoryFocusKey,
} from "./orbit-interaction";
import RepositoryPreview, {
  CAPABILITY_PREVIEW_ID,
  moonListId,
} from "./RepositoryPreview";
import styles from "./capability-orbit.module.css";

/**
 * The single server-rendered fallback tree. It is present in the initial HTML
 * with all seven groups and all repository links, remains mounted beside the
 * scene, and is `hidden` + `inert` while the canvas is the active tree.
 *
 * Native `<details>` disclosures expose the same hierarchy without hover,
 * JavaScript, WebGL, or motion. Context loss re-activates this tree with the
 * same logical group/preview and the host restores the equivalent focus key.
 */
export default function CapabilityFallback({
  groups,
  view,
  interactive,
  onGroupFocus,
  onMoonFocus,
  onClosePreview,
}: {
  groups: readonly CapabilityOrbitGroup[];
  view: OrbitDerivedView;
  interactive: boolean;
  onGroupFocus: (groupId: CapabilityId) => void;
  onMoonFocus: (groupId: CapabilityId, slug: string) => void;
  onClosePreview: (slug: string) => void;
}) {
  const previewGroup = groups.find((group) => group.id === view.groupId);
  const previewMoon: CapabilityOrbitRepository | undefined =
    previewGroup?.moons.find((moon) => moon.slug === view.previewSlug);

  return (
    <div
      className={styles.fallback}
      data-tree="fallback"
      data-capability-fallback=""
      role="region"
      aria-label="Capability repository index"
      hidden={!interactive}
      inert={!interactive}
    >
      <p className={styles.fallbackIntro}>
        Browse seven capability groups and every listed repository.
      </p>
      <div className={styles.fallbackGroups}>
        {groups.map((group) => {
          // The inactive fallback stays mounted for SSR/context-loss parity,
          // but only the active tree may own the preview and its DOM id.
          const showPreview =
            interactive &&
            group.id === view.groupId &&
            previewMoon !== undefined;
          return (
            <details
              key={group.id}
              className={styles.fallbackGroup}
              open
              data-fallback-group={group.id}
            >
              <summary
                className={styles.fallbackSummary}
                data-focus-key={groupFocusKey(group.id)}
                onFocus={() => onGroupFocus(group.id)}
              >
                <span className={styles.fallbackGroupName}>{group.label}</span>
                <span className={styles.fallbackCount} aria-hidden="true">
                  {group.count}
                </span>
              </summary>
              <p className={styles.fallbackDescription}>{group.description}</p>
              <ul className={styles.fallbackList} id={moonListId(group.id)}>
                {group.moons.map((moon) => (
                  <li key={moon.slug} className={styles.fallbackItem}>
                    <Link
                      href={moon.href}
                      prefetch={false}
                      className={styles.fallbackLink}
                      data-focus-key={repositoryFocusKey(moon.slug)}
                      onFocus={() => onMoonFocus(group.id, moon.slug)}
                    >
                      <span>{moon.displayName}</span>
                      {moon.private ? (
                        <span className={styles.fallbackPrivate}>
                          Private source
                        </span>
                      ) : null}
                    </Link>
                  </li>
                ))}
              </ul>
              <Link
                href={group.registry.href}
                prefetch={false}
                className={styles.fallbackRegistry}
              >
                {group.registry.label}
              </Link>
              {showPreview && previewMoon ? (
                <div className={styles.fallbackPreview}>
                  <RepositoryPreview
                    group={group}
                    moon={previewMoon}
                    pinned={view.previewPinned}
                    embedded
                    previewId={CAPABILITY_PREVIEW_ID}
                    onClose={onClosePreview}
                  />
                </div>
              ) : null}
            </details>
          );
        })}
      </div>
    </div>
  );
}

export { previewFocusKey };
