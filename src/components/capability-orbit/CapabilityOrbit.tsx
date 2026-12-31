"use client";

import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
  type FocusEvent as ReactFocusEvent,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
  type TouchEvent as ReactTouchEvent,
} from "react";
import { CAPABILITY_IDS, type CapabilityId } from "@/data/capability-meta";
import type {
  CapabilityOrbitDTO,
  CapabilityOrbitGroup,
} from "@/lib/capability-orbit";
import { parseCosmosOverride, pickNavigatorMode } from "@/lib/cosmos-mode";
import { planetQuality, readDeviceMemory } from "@/lib/render-capability";
import { probeWebGL } from "@/lib/webgl-probe";
import { useMediaQuery } from "@/lib/use-media-query";
import { useSaveData } from "@/lib/use-save-data";
import DecorativeEffectBoundary from "@/components/DecorativeEffectBoundary";
import type { SceneFrameLifecycle } from "@/components/scene/SceneFrame";
import CapabilityFallback from "./CapabilityFallback";
import RepositoryPreview, {
  CAPABILITY_PREVIEW_ID,
  moonListId,
} from "./RepositoryPreview";
import type {
  CapabilityMarkerHandlers,
  CapabilityPointerSample,
} from "./CapabilityMarkers";
import {
  adjacentCapability,
  deriveOrbitView,
  groupFocusKey,
  initialOrbitInteractionState,
  isMotionPaused,
  orbitReducer,
  previewFocusKey,
  repositoryFocusKey,
  swipeDirection,
  type OrbitPinSource,
  type OrbitSceneStatus,
} from "./orbit-interaction";
import styles from "./capability-orbit.module.css";

// Keep Three.js out of the initial bundle. The scene is progressive
// enhancement: it loads when the visitor first engages the navigator.
const CapabilityScene = lazy(() => import("./CapabilityScene"));

const FIRST_FRAME_TIMEOUT_MS = 6000;
const SYNTHETIC_MOUSE_WINDOW_MS = 800;
const POINTER_FOCUS_REVEAL_SUPPRESSION_MS = 1000;
const PREVIEW_POINTER_GRACE_MS = 220;

export interface CapabilityOrbitProps {
  /** The strict server-built DTO. `groups` is accepted for page composition. */
  data?: CapabilityOrbitDTO;
  groups?: readonly CapabilityOrbitGroup[];
  className?: string;
}

/**
 * Capability orbit host (U12).
 *
 * The server render is the complete, usable fallback: seven groups and every
 * repository link, with no canvas. After hydration the host makes one
 * deterministic capability decision, mounts the scene when allowed, and hands
 * pointer interaction to the rendered planets/moons after a real first frame.
 * DOM labels remain keyboard/screen-reader/touch-accessible controls. The same
 * reducer channels and stable focus keys survive that swap and context loss.
 * The scene is requested when the navigator becomes substantially visible or
 * receives pointer, focus, or touch engagement. The complete static fallback
 * remains the stable first paint until the scene has rendered.
 */
export default function CapabilityOrbit({
  data,
  groups: groupsProp,
  className,
}: CapabilityOrbitProps) {
  const groups = useMemo(
    () => data?.groups ?? groupsProp ?? [],
    [data?.groups, groupsProp],
  );
  const [state, dispatch] = useReducer(
    orbitReducer,
    initialOrbitInteractionState,
  );
  const [mode, setMode] = useState<"static" | "lite" | "full" | null>(null);
  const [sceneEpoch, setSceneEpoch] = useState(0);
  const [status, setStatus] = useState<OrbitSceneStatus>("idle");
  const [scenePaused, setScenePaused] = useState(false);
  const [sceneRequested, setSceneRequested] = useState(false);
  const [readyKey, setReadyKey] = useState<string | null>(null);
  const [watchdogKey, setWatchdogKey] = useState<string | null>(null);
  const [suppressedPreview, setSuppressedPreview] = useState(false);

  const rootRef = useRef<HTMLElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const modeRef = useRef<"static" | "lite" | "full" | null>(null);
  const everReadyKeyRef = useRef<string | null>(null);
  const [lastGroup, setLastGroup] = useState<CapabilityId>(
    groups[0]?.id ?? CAPABILITY_IDS[0],
  );
  const lastFocusKeyRef = useRef<string | null>(null);
  const focusWithinRef = useRef(false);
  const suppressFocusKeyRef = useRef<string | null>(null);
  const pendingFocusKeyRef = useRef<string | null>(null);
  const lastTouchRef = useRef(0);
  const lastPointerDownAtRef = useRef(0);
  const pointerGraceTimerRef = useRef<number | null>(null);
  const lastPointerPositionRef = useRef<{ x: number; y: number } | null>(null);
  const suppressedPointerRef = useRef<{ x: number; y: number } | null>(null);
  const suppressedMoonPointerRef = useRef<{ x: number; y: number } | null>(
    null,
  );
  const touchStartRef = useRef<{
    x: number;
    y: number;
    identifier: number;
  } | null>(null);

  const reducedMotion = useMediaQuery("(prefers-reduced-motion: reduce)", true);
  const saveData = useSaveData(true);
  const coarsePointer = useMediaQuery("(pointer: coarse)", false);

  const sceneKey = `${mode ?? "static"}:${sceneEpoch}`;
  // A fresh engagement retries a scene generation that previously timed out.
  const requestScene = useCallback(() => {
    setSceneRequested(true);
    setWatchdogKey((current) => (current === sceneKey ? null : current));
  }, [sceneKey]);
  const sceneAllowed =
    sceneRequested &&
    mode !== null &&
    mode !== "static" &&
    watchdogKey !== sceneKey;
  const sceneActive =
    sceneAllowed && readyKey === sceneKey && status === "ready";
  const sceneStatus = sceneActive ? "ready" : status;
  const motionPaused = isMotionPaused(state);
  const quality =
    mode === "full"
      ? planetQuality({
          coarsePointer,
          deviceMemory: readDeviceMemory(),
        })
      : "lite";

  // One startup decision per changed capability input. Unknown memory is
  // intentionally lite through pickNavigatorMode; hard gates stay static.
  useEffect(() => {
    const sync = () => {
      const next = pickNavigatorMode({
        reducedMotion,
        webgl: probeWebGL(),
        saveData,
        deviceMemory: readDeviceMemory(),
        override: parseCosmosOverride(window.location.search),
      });
      if (modeRef.current !== next) {
        modeRef.current = next;
        setSceneEpoch((epoch) => epoch + 1);
      }
      setMode(next);
      dispatch({ type: "motion/reduced", reduced: reducedMotion });
    };
    sync();
  }, [reducedMotion, saveData]);

  // The home page leads with the orbit, so load the scene as soon as a
  // meaningful part of it is on screen. Offscreen instances stay lazy.
  useEffect(() => {
    if (sceneRequested || mode === null || mode === "static") return;
    const root = rootRef.current;
    if (!root || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) requestScene();
      },
      { threshold: 0.25 },
    );
    observer.observe(root);
    return () => observer.disconnect();
  }, [mode, requestScene, sceneRequested]);

  const handleSceneStatus = useCallback(
    (next: OrbitSceneStatus) => {
      setStatus(next);
      dispatch({ type: "scene/status", status: next });
      if (next === "ready") {
        everReadyKeyRef.current = sceneKey;
        setReadyKey(sceneKey);
        return;
      }
      setReadyKey((current) => (current === sceneKey ? null : current));
      // A renderer error has no canvas to recover in this generation.
      if (next === "error") setWatchdogKey(sceneKey);
    },
    [sceneKey],
  );

  const handleSceneLifecycle = useCallback((lifecycle: SceneFrameLifecycle) => {
    setScenePaused(lifecycle.paused);
  }, []);
  const handleSceneFailure = useCallback(() => {
    handleSceneStatus("error");
  }, [handleSceneStatus]);

  // Host-owned first-frame watchdog. The budget starts only once the lazy
  // scene has mounted and reported loading, so chunk download/parse time is
  // not mistaken for a renderer stall. Paused/offscreen scenes keep the full
  // budget for their first visible frame; later context loss waits for
  // SceneFrame's restoration path.
  useEffect(() => {
    if (!sceneAllowed || status !== "loading" || scenePaused) return;
    if (everReadyKeyRef.current === sceneKey) return;
    const timer = window.setTimeout(() => {
      if (everReadyKeyRef.current === sceneKey) return;
      setWatchdogKey(sceneKey);
      handleSceneStatus("fallback");
    }, FIRST_FRAME_TIMEOUT_MS);
    return () => window.clearTimeout(timer);
  }, [
    handleSceneStatus,
    sceneAllowed,
    sceneKey,
    readyKey,
    scenePaused,
    status,
  ]);

  const derived = deriveOrbitView(state);
  const previewSlug = suppressedPreview ? null : derived.previewSlug;
  const view = {
    ...derived,
    previewSlug,
    previewPinned: suppressedPreview ? false : derived.previewPinned,
  };
  const previewGroup = groups.find((group) => group.id === view.groupId);
  const previewMoon = previewGroup?.moons.find(
    (moon) => moon.slug === view.previewSlug,
  );
  const rovingGroupId = state.focusGroup ?? lastGroup;

  const focusKeyInTree = useCallback(
    (key: string, tree: "scene" | "fallback"): boolean => {
      const root = rootRef.current;
      const container = root?.querySelector<HTMLElement>(
        `[data-tree="${tree}"]`,
      );
      const target = container?.querySelector<HTMLElement>(
        `[data-focus-key="${key}"]`,
      );
      if (!target) return false;
      if (document.activeElement === target) return true;
      suppressFocusKeyRef.current = key;
      target.focus({ preventScroll: true });
      if (document.activeElement !== target) {
        suppressFocusKeyRef.current = null;
        return false;
      }
      return true;
    },
    [],
  );

  // Focus restoration after the controlled tree swap. Inactive trees remain
  // mounted; only the active one can receive this focus.
  const wasSceneActive = useRef(sceneActive);
  useEffect(() => {
    const changed = wasSceneActive.current !== sceneActive;
    wasSceneActive.current = sceneActive;
    if (!changed || !focusWithinRef.current) return;
    const key = lastFocusKeyRef.current ?? state.focusKey;
    if (!key) return;
    const tree = sceneActive ? "scene" : "fallback";

    // Drei's Html portals update their marker wrappers on their own frame.
    // Retry the focus transfer until the newly active marker is focusable;
    // focus intent is preserved across the browser's inert-tree blur to body.
    if (focusKeyInTree(key, tree)) return;
    let frame = 0;
    let attempts = 0;
    const restore = () => {
      if (!focusWithinRef.current) return;
      if (focusKeyInTree(key, tree)) return;
      attempts += 1;
      if (attempts < 60) frame = window.requestAnimationFrame(restore);
    };
    frame = window.requestAnimationFrame(restore);
    return () => window.cancelAnimationFrame(frame);
  }, [sceneActive, focusKeyInTree, state.focusKey]);

  // Programmatic focus intents are applied after the reducer render, so the
  // target preview/marker exists before focus moves.
  useEffect(() => {
    const key = pendingFocusKeyRef.current;
    if (!key) return;
    pendingFocusKeyRef.current = null;
    focusKeyInTree(key, sceneActive ? "scene" : "fallback");
  }, [state, sceneActive, previewSlug, suppressedPreview, focusKeyInTree]);

  // Track focus ownership without treating a tree swap's synthetic blur as the
  // user leaving the navigator. Explicit outside pointerdown, focus on another
  // control, and window blur all cancel a pending focus transfer.
  useEffect(() => {
    const onFocusIn = (event: globalThis.FocusEvent) => {
      const target = event.target;
      if (!(target instanceof Node)) return;
      const root = rootRef.current;
      if (!root?.contains(target)) {
        // When the active tree becomes inert the browser can blur its control
        // to body. That is a tree-swap artifact, not a user leaving; real
        // outside pointerdown/Tab intent clears focus ownership separately.
        if (target === document.body || target === document.documentElement) {
          return;
        }
        focusWithinRef.current = false;
        return;
      }
      focusWithinRef.current = true;
      if (target instanceof Element) {
        const keyed = target.closest("[data-focus-key]");
        const key = keyed?.getAttribute("data-focus-key");
        if (key) lastFocusKeyRef.current = key;
      }
    };
    const onPointerDown = (event: globalThis.PointerEvent) => {
      const target = event.target;
      if (!(target instanceof Node)) return;
      const root = rootRef.current;
      if (root && !root.contains(target)) focusWithinRef.current = false;
    };
    const onWindowBlur = () => {
      focusWithinRef.current = false;
    };
    document.addEventListener("focusin", onFocusIn);
    document.addEventListener("pointerdown", onPointerDown, true);
    window.addEventListener("blur", onWindowBlur);
    return () => {
      document.removeEventListener("focusin", onFocusIn);
      document.removeEventListener("pointerdown", onPointerDown, true);
      window.removeEventListener("blur", onWindowBlur);
    };
  }, []);

  // Outside dismissal never prevents the outside action itself.
  useEffect(() => {
    if (!state.pinned && !previewSlug) return;
    const onPointerDown = (event: globalThis.PointerEvent) => {
      const target = event.target;
      if (!(target instanceof Node)) return;
      const element = target instanceof Element ? target : null;
      if (element?.closest("[data-repository-preview]")) return;
      if (
        element?.closest(
          "[data-orbit-group], [data-orbit-moon], [data-orbit-hit-area]",
        )
      ) {
        return;
      }
      const root = rootRef.current;
      if (!root?.contains(target)) focusWithinRef.current = false;
      setSuppressedPreview(false);
      dispatch({ type: "dismiss/outside" });
    };
    document.addEventListener("pointerdown", onPointerDown, true);
    return () =>
      document.removeEventListener("pointerdown", onPointerDown, true);
  }, [state.pinned, previewSlug]);

  const recentTouch = useCallback(
    () => Date.now() - lastTouchRef.current < SYNTHETIC_MOUSE_WINDOW_MS,
    [],
  );
  const cancelPointerGrace = useCallback(() => {
    if (pointerGraceTimerRef.current === null) return;
    window.clearTimeout(pointerGraceTimerRef.current);
    pointerGraceTimerRef.current = null;
  }, []);
  const shouldIgnoreStationaryMoonEnter = useCallback(
    (event: CapabilityPointerSample) => {
      const suppressed = suppressedMoonPointerRef.current;
      if (!suppressed) return false;
      if (
        Math.hypot(event.clientX - suppressed.x, event.clientY - suppressed.y) <
        2
      ) {
        return true;
      }
      suppressedMoonPointerRef.current = null;
      return false;
    },
    [],
  );
  const shouldIgnoreStationaryPointerEnter = useCallback(
    (event: CapabilityPointerSample) => {
      const suppressed = suppressedPointerRef.current;
      if (!suppressed) return false;
      if (
        Math.hypot(event.clientX - suppressed.x, event.clientY - suppressed.y) <
        2
      ) {
        return true;
      }
      suppressedPointerRef.current = null;
      return false;
    },
    [],
  );
  useEffect(() => {
    const trackPointer = (event: globalThis.PointerEvent) => {
      lastPointerPositionRef.current = {
        x: event.clientX,
        y: event.clientY,
      };
      const suppressedMoon = suppressedMoonPointerRef.current;
      if (
        suppressedMoon &&
        Math.hypot(
          event.clientX - suppressedMoon.x,
          event.clientY - suppressedMoon.y,
        ) >= 2
      ) {
        suppressedMoonPointerRef.current = null;
      }
    };
    document.addEventListener("pointermove", trackPointer, { passive: true });
    document.addEventListener("pointerdown", trackPointer, { passive: true });
    return () => {
      document.removeEventListener("pointermove", trackPointer);
      document.removeEventListener("pointerdown", trackPointer);
    };
  }, []);
  const schedulePointerLeave = useCallback(
    (action: "moon" | "preview") => {
      cancelPointerGrace();
      pointerGraceTimerRef.current = window.setTimeout(() => {
        pointerGraceTimerRef.current = null;
        dispatch(
          action === "moon"
            ? { type: "pointer/leave-moon", toPreview: false }
            : { type: "pointer/leave-preview", toMoon: false },
        );
      }, PREVIEW_POINTER_GRACE_MS);
    },
    [cancelPointerGrace],
  );
  useEffect(() => cancelPointerGrace, [cancelPointerGrace]);

  // The transient preview body is pointer-transparent so it cannot cover a
  // marker's click target. Track its rectangle at document level to preserve
  // the hover state while the pointer crosses that body toward an action.
  useEffect(() => {
    if (!previewGroup || !previewMoon || view.previewPinned) return;
    const groupId = previewGroup.id;
    const slug = previewMoon.slug;
    let wasInside = false;
    const onPointerMove = (event: globalThis.PointerEvent) => {
      const preview = document.querySelector<HTMLElement>(
        "[data-repository-preview]",
      );
      if (!preview) return;
      const rect = preview.getBoundingClientRect();
      const inside =
        event.clientX >= rect.left &&
        event.clientX <= rect.right &&
        event.clientY >= rect.top &&
        event.clientY <= rect.bottom;
      if (inside) {
        cancelPointerGrace();
        dispatch({ type: "pointer/enter-preview", groupId, slug });
      } else if (wasInside) {
        schedulePointerLeave("preview");
      }
      wasInside = inside;
    };
    document.addEventListener("pointermove", onPointerMove, { passive: true });
    return () => document.removeEventListener("pointermove", onPointerMove);
  }, [
    cancelPointerGrace,
    previewGroup,
    previewMoon,
    schedulePointerLeave,
    view.previewPinned,
  ]);
  // React's synthetic pointerleave can fire while moving between a marker and
  // the portal overlay even though the pointer is still inside the navigator.
  // The native event has the correct subtree semantics: it fires only when the
  // pointer actually exits the root, keeping revealed moons reachable.
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const onPointerLeave = (event: globalThis.PointerEvent) => {
      if (event.pointerType === "touch" || recentTouch()) return;
      cancelPointerGrace();
      dispatch({ type: "pointer/leave-scene" });
    };
    root.addEventListener("pointerleave", onPointerLeave);
    return () => root.removeEventListener("pointerleave", onPointerLeave);
  }, [cancelPointerGrace, recentTouch]);

  const suppressSyntheticMouse = useCallback(
    (event?: { pointerType?: string }) => {
      if (event?.pointerType === "touch") return false;
      return recentTouch();
    },
    [recentTouch],
  );
  const consumeSuppressedFocus = useCallback((key: string) => {
    if (suppressFocusKeyRef.current !== key) return false;
    suppressFocusKeyRef.current = null;
    return true;
  }, []);

  const revealStage = useCallback(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const rect = stage.getBoundingClientRect();
    const viewportHeight = window.visualViewport?.height ?? window.innerHeight;
    if (rect.top >= 0 && rect.bottom <= viewportHeight) return;
    // The navigator is embedded below the home hero on narrow screens. Bring
    // the complete marker field into view when focus or touch activation enters
    // it, rather than leaving the stage clipped by the document fold. Centering
    // a stage that fits leaves room for both the sticky header and scroll-anchor
    // adjustments while the marker lanes settle.
    stage.scrollIntoView({
      behavior: "instant",
      block: rect.height <= viewportHeight ? "center" : "start",
      inline: "nearest",
    });
  }, []);

  // Mouse focus already has a native scroll contract. Moving the stage between
  // pointerdown and pointerup would retarget the click, so only reveal for
  // keyboard or programmatic focus. Touch reveals from activation after tap.
  const revealStageForFocus = useCallback(() => {
    if (
      Date.now() - lastPointerDownAtRef.current <
      POINTER_FOCUS_REVEAL_SUPPRESSION_MS
    ) {
      return;
    }
    revealStage();
  }, [revealStage]);

  const onGroupFocus = useCallback(
    (groupId: CapabilityId) => {
      setLastGroup(groupId);
      if (consumeSuppressedFocus(groupFocusKey(groupId))) return;
      setSuppressedPreview(false);
      revealStageForFocus();
      dispatch({ type: "focus/group", groupId });
    },
    [consumeSuppressedFocus, revealStageForFocus],
  );

  const onMoonFocus = useCallback(
    (groupId: CapabilityId, slug: string) => {
      setLastGroup(groupId);
      if (consumeSuppressedFocus(repositoryFocusKey(slug))) return;
      setSuppressedPreview(false);
      revealStageForFocus();
      dispatch({ type: "focus/moon", groupId, slug });
    },
    [consumeSuppressedFocus, revealStageForFocus],
  );

  const onGroupActivate = useCallback(
    (groupId: CapabilityId, source: OrbitPinSource) => {
      if (source === "pointer") {
        suppressedMoonPointerRef.current = lastPointerPositionRef.current;
      }
      setLastGroup(groupId);
      setSuppressedPreview(false);
      revealStage();
      if (state.pinned && state.pinned.groupId !== groupId) {
        dispatch({ type: "dismiss/outside" });
      }
      dispatch({ type: "focus/group", groupId });
    },
    [revealStage, state.pinned],
  );

  const onSceneMissed = useCallback(() => {
    setSuppressedPreview(false);
    dispatch({ type: "dismiss/outside" });
  }, []);

  const onGroupKeyDown = useCallback(
    (groupId: CapabilityId, key: string) => {
      const index = groups.findIndex((group) => group.id === groupId);
      if (index < 0 || groups.length === 0) return;
      let nextIndex = index;
      if (key === "ArrowRight" || key === "ArrowDown") {
        nextIndex = (index + 1) % groups.length;
      } else if (key === "ArrowLeft" || key === "ArrowUp") {
        nextIndex = (index - 1 + groups.length) % groups.length;
      } else if (key === "Home") {
        nextIndex = 0;
      } else if (key === "End") {
        nextIndex = groups.length - 1;
      } else {
        return;
      }
      const target = groups[nextIndex].id;
      setLastGroup(target);
      setSuppressedPreview(false);
      pendingFocusKeyRef.current = groupFocusKey(target);
      dispatch({ type: "focus/group", groupId: target });
    },
    [groups],
  );

  const onGroupPointerEnter = useCallback(
    (groupId: CapabilityId, event: CapabilityPointerSample) => {
      if (suppressSyntheticMouse(event)) return;
      if (shouldIgnoreStationaryPointerEnter(event)) return;
      // Hovering a planet reveals its moons where the pointer already sits.
      // Hold moon previews until the pointer actually moves away from here.
      suppressedMoonPointerRef.current = {
        x: event.clientX,
        y: event.clientY,
      };
      cancelPointerGrace();
      setSuppressedPreview(false);
      dispatch({ type: "modality/set", modality: "pointer" });
      dispatch({ type: "pointer/enter-group", groupId });
    },
    [
      cancelPointerGrace,
      shouldIgnoreStationaryPointerEnter,
      suppressSyntheticMouse,
    ],
  );

  const onMoonPointerEnter = useCallback(
    (groupId: CapabilityId, slug: string, event: CapabilityPointerSample) => {
      if (suppressSyntheticMouse(event)) return;
      if (shouldIgnoreStationaryPointerEnter(event)) return;
      if (shouldIgnoreStationaryMoonEnter(event)) return;
      cancelPointerGrace();
      setSuppressedPreview(false);
      dispatch({ type: "modality/set", modality: "pointer" });
      dispatch({ type: "pointer/enter-moon", groupId, slug });
    },
    [
      cancelPointerGrace,
      shouldIgnoreStationaryMoonEnter,
      shouldIgnoreStationaryPointerEnter,
      suppressSyntheticMouse,
    ],
  );

  const onMoonPointerLeave = useCallback(
    (toPreview: boolean) => {
      if (recentTouch()) return;
      cancelPointerGrace();
      if (toPreview) {
        dispatch({ type: "pointer/leave-moon", toPreview: true });
        return;
      }
      // Collision-aware placement can leave a small gap between the moon and
      // its preview. Keep the preview mounted briefly so the pointer can cross
      // that gap; entering the preview or another marker cancels the timer.
      schedulePointerLeave("moon");
    },
    [cancelPointerGrace, recentTouch, schedulePointerLeave],
  );

  const onMoonActivate = useCallback(
    (groupId: CapabilityId, slug: string, source: OrbitPinSource) => {
      setLastGroup(groupId);
      setSuppressedPreview(false);
      if (state.pinned?.groupId === groupId && state.pinned.slug === slug) {
        dispatch({ type: "unpin" });
        return;
      }
      if (source === "keyboard") {
        dispatch({ type: "focus/moon", groupId, slug });
        dispatch({ type: "pin", source: "keyboard" });
        pendingFocusKeyRef.current = previewFocusKey(slug);
        return;
      }
      // Pointer/touch activation pins without moving DOM focus.
      dispatch({ type: "pointer/enter-moon", groupId, slug });
      dispatch({ type: "pin", source: "pointer" });
    },
    [state.pinned],
  );

  const onClosePreview = useCallback(
    (slug: string) => {
      const groupId = previewGroup?.id ?? state.focusGroup ?? undefined;
      suppressedPointerRef.current = lastPointerPositionRef.current;
      setSuppressedPreview(true);
      pendingFocusKeyRef.current = repositoryFocusKey(slug);
      if (state.pinned) {
        dispatch({ type: "unpin" });
      } else if (groupId) {
        dispatch({ type: "focus/moon", groupId, slug });
      }
    },
    [previewGroup?.id, state.focusGroup, state.pinned],
  );

  const onPreviewPointerEnter = useCallback(
    (groupId: string, slug: string) => {
      if (recentTouch()) return;
      cancelPointerGrace();
      setSuppressedPreview(false);
      dispatch({
        type: "pointer/enter-preview",
        groupId: groupId as CapabilityId,
        slug,
      });
    },
    [cancelPointerGrace, recentTouch],
  );

  const onPreviewPointerLeave = useCallback(
    (toMoon: boolean) => {
      if (recentTouch()) return;
      cancelPointerGrace();
      if (toMoon) {
        dispatch({ type: "pointer/leave-preview", toMoon: true });
        return;
      }
      schedulePointerLeave("preview");
    },
    [cancelPointerGrace, recentTouch, schedulePointerLeave],
  );

  const onRootPointerDown = useCallback(
    (event: ReactPointerEvent<HTMLElement>) => {
      lastPointerDownAtRef.current = Date.now();
      if (event.pointerType === "touch") {
        lastTouchRef.current = Date.now();
        touchStartRef.current = {
          x: event.clientX,
          y: event.clientY,
          identifier: event.pointerId,
        };
        dispatch({ type: "modality/set", modality: "touch" });
        return;
      }
      dispatch({ type: "modality/set", modality: "pointer" });
    },
    [],
  );

  const onRootPointerUp = useCallback(
    (event: ReactPointerEvent<HTMLElement>) => {
      lastPointerDownAtRef.current = 0;
      const start = touchStartRef.current;
      touchStartRef.current = null;
      if (!start || start.identifier !== event.pointerId) return;
      const deltaX = event.clientX - start.x;
      const deltaY = event.clientY - start.y;
      const direction = swipeDirection(deltaX, deltaY);
      if (!direction) return;
      const current = state.focusGroup ?? state.pointerGroup;
      if (!current) return;
      const target = adjacentCapability(current, direction);
      setLastGroup(target);
      setSuppressedPreview(false);
      pendingFocusKeyRef.current = groupFocusKey(target);
      dispatch({ type: "swipe", deltaX, deltaY });
    },
    [state.focusGroup, state.pointerGroup],
  );

  const onRootTouchStart = useCallback(
    (event: ReactTouchEvent<HTMLElement>) => {
      lastTouchRef.current = Date.now();
      const touch = event.touches[0];
      if (!touch) return;
      touchStartRef.current = {
        x: touch.clientX,
        y: touch.clientY,
        identifier: touch.identifier,
      };
    },
    [],
  );

  const onRootKeyDownCapture = useCallback(
    (event: ReactKeyboardEvent<HTMLElement>) => {
      requestScene();
      lastPointerDownAtRef.current = 0;
      if (state.modality !== "keyboard") {
        dispatch({ type: "modality/set", modality: "keyboard" });
      }
      if (event.key !== "Escape") return;

      const before = state;
      let restoreKey: string | null = null;
      if (before.pinned) {
        // The reducer keeps focusMoon while unwinding a pin. Suppress the
        // focus-driven transient preview so Escape visibly removes one level.
        restoreKey = repositoryFocusKey(before.pinned.slug);
        setSuppressedPreview(true);
      } else {
        if (before.focusMoon) {
          restoreKey = before.focusGroup
            ? groupFocusKey(before.focusGroup)
            : null;
        }
        setSuppressedPreview(false);
      }
      dispatch({ type: "escape" });
      if (restoreKey) {
        pendingFocusKeyRef.current = restoreKey;
      } else if (before.focusGroup) {
        // Ring level: the stage is a programmatically focusable, non-control.
        stageRef.current?.focus({ preventScroll: true });
      }
    },
    [requestScene, state],
  );

  const markerHandlers: CapabilityMarkerHandlers = {
    onGroupPointerEnter,
    onGroupFocus,
    onGroupActivate,
    onGroupKeyDown,
    onMoonPointerEnter,
    onMoonPointerLeave,
    onMoonFocus,
    onMoonActivate,
  };

  const rootClassName = ["capability-orbit", styles.navigator, className ?? ""]
    .filter(Boolean)
    .join(" ");

  return (
    <section
      ref={rootRef}
      className={rootClassName}
      aria-label="Capability repository navigator"
      data-capability-orbit=""
      data-scene-mode={mode ?? "static"}
      data-scene-status={sceneStatus}
      data-motion-paused={motionPaused ? "true" : "false"}
      onPointerEnter={requestScene}
      onPointerDownCapture={requestScene}
      onFocusCapture={requestScene}
      onPointerDown={onRootPointerDown}
      onPointerUp={onRootPointerUp}
      onPointerCancel={() => {
        touchStartRef.current = null;
      }}
      onTouchStart={onRootTouchStart}
      onKeyDownCapture={onRootKeyDownCapture}
    >
      <div className={styles.toolbar}>
        <p className={styles.toolbarNote}>
          <span className={styles.toolbarNoteFull}>
            Seven capability groups. Hover a planet to expand its moons; click a
            repository to pin its preview.
          </span>
          <span className={styles.toolbarNoteShort}>
            Tap a planet, then a moon, for its preview.
          </span>
        </p>
        {mode !== null && mode !== "static" ? (
          <button
            type="button"
            className={styles.pauseButton}
            aria-pressed={state.motionPaused}
            onClick={() => dispatch({ type: "pause/toggle" })}
          >
            {state.motionPaused ? "Resume motion" : "Pause motion"}
          </button>
        ) : null}
      </div>

      <div
        ref={stageRef}
        className={styles.stage}
        tabIndex={-1}
        data-orbit-ring=""
        aria-label="Capability orbit"
      >
        {sceneAllowed ? (
          <div
            className={styles.sceneLayer}
            data-tree="scene"
            data-active={sceneActive ? "true" : "false"}
            inert={!sceneActive}
            aria-hidden={!sceneActive}
          >
            <DecorativeEffectBoundary onError={handleSceneFailure}>
              <Suspense fallback={null}>
                <CapabilityScene
                  key={sceneKey}
                  groups={groups}
                  activeGroupId={view.groupId}
                  previewSlug={view.previewSlug}
                  previewPinned={view.previewPinned}
                  rovingGroupId={rovingGroupId}
                  interactive={sceneActive}
                  motionPaused={motionPaused}
                  quality={quality}
                  onStatusChange={handleSceneStatus}
                  onLifecycleChange={handleSceneLifecycle}
                  onSceneMissed={onSceneMissed}
                  {...markerHandlers}
                />
              </Suspense>
            </DecorativeEffectBoundary>
            {sceneActive && previewGroup && previewMoon ? (
              <RepositoryPreview
                group={previewGroup}
                moon={previewMoon}
                pinned={view.previewPinned}
                stageRef={stageRef}
                previewId={CAPABILITY_PREVIEW_ID}
                onClose={onClosePreview}
                onPointerEnter={onPreviewPointerEnter}
                onPointerLeave={onPreviewPointerLeave}
              />
            ) : null}
          </div>
        ) : null}

        <CapabilityFallback
          groups={groups}
          view={view}
          interactive={!sceneActive}
          onGroupFocus={onGroupFocus}
          onMoonFocus={onMoonFocus}
          onClosePreview={onClosePreview}
        />
      </div>
      <span
        className={styles.srOnly}
        data-moon-list-id={moonListId(rovingGroupId)}
      >
        {`${groups.length} capability groups, ${groups.reduce(
          (total, group) => total + group.moons.length,
          0,
        )} repositories.`}
      </span>
    </section>
  );
}

/** Exposed for isolated tests: the fallback is the complete DTO projection. */
export function capabilityLinkCount(
  groups: readonly CapabilityOrbitGroup[],
): number {
  return groups.reduce((total, group) => total + group.moons.length, 0);
}

/** Exposed for isolated tests: focus keys stay logical across tree swaps. */
export { groupFocusKey, previewFocusKey, repositoryFocusKey };

/** Exposed for isolated tests: stable moon-list ids per capability. */
export { moonListId };

/** Exposed for isolated tests: marker contract shape. */
export type { CapabilityMarkerHandlers };

/** Exposed for isolated tests: the host accepts the strict DTO. */
export type { CapabilityOrbitDTO };

/** Exposed for isolated tests: group ids remain the seven U3 ids. */
export { CAPABILITY_IDS };

/** Exposed for isolated tests: focus event helper is intentionally unused. */
export type OrbitFocusEvent = ReactFocusEvent<HTMLElement>;
