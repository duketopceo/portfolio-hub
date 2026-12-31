/**
 * Pure capability-orbit interaction reducer (KTD4).
 *
 * Client-safe and deliberately independent of the server DTO module: it imports
 * only the capability id list. Pointer, focus, pinned preview, scene lifecycle,
 * and motion are separate channels, so moving a pointer can never unmount a
 * focused control. Unknown events (including R3F raycast events) are ignored.
 *
 * Stable focus keys (`group:`, `repository:`, `preview:`) survive scene
 * failure/context loss and let the fallback list restore an equivalent target.
 */

import {
  CAPABILITY_IDS,
  type CapabilityId,
} from "@/data/capability-meta";

export type OrbitSceneStatus =
  | "idle"
  | "loading"
  | "ready"
  | "fallback"
  | "context-lost"
  | "error";

export type OrbitModality = "pointer" | "keyboard" | "touch";
export type OrbitPinSource = "pointer" | "keyboard";
export type OrbitSwipeDirection = "next" | "previous";

export interface OrbitPinnedPreview {
  groupId: CapabilityId;
  slug: string;
}

export interface OrbitInteractionState {
  /** Hover channel: the capability under the pointer, if any. */
  pointerGroup: CapabilityId | null;
  /** Focus channel: the capability with DOM focus / keyboard selection. */
  focusGroup: CapabilityId | null;
  /** Hover channel: the repository moon under the pointer, if any. */
  pointerMoon: string | null;
  /** Focus channel: the repository moon with DOM focus, if any. */
  focusMoon: string | null;
  /** Explicit preview lock. Outranks both pointer and focus in the view. */
  pinned: OrbitPinnedPreview | null;
  sceneStatus: OrbitSceneStatus;
  modality: OrbitModality;
  motionPaused: boolean;
  reducedMotion: boolean;
  /** Stable restoration target for the DOM/fallback list. */
  focusKey: string | null;
}

export const initialOrbitInteractionState: OrbitInteractionState = {
  pointerGroup: null,
  focusGroup: null,
  pointerMoon: null,
  focusMoon: null,
  pinned: null,
  sceneStatus: "idle",
  modality: "pointer",
  motionPaused: false,
  reducedMotion: false,
  focusKey: null,
};

export type OrbitInteractionAction =
  | { type: "pointer/enter-group"; groupId: CapabilityId }
  | { type: "pointer/enter-moon"; groupId: CapabilityId; slug: string }
  | { type: "pointer/leave-moon"; toPreview?: boolean }
  | { type: "pointer/enter-preview"; groupId: CapabilityId; slug: string }
  | { type: "pointer/leave-preview"; toMoon?: boolean }
  | { type: "pointer/leave-scene" }
  | { type: "focus/group"; groupId: CapabilityId }
  | { type: "focus/moon"; groupId: CapabilityId; slug: string }
  | { type: "focus/leave" }
  | { type: "pin"; source: OrbitPinSource }
  | { type: "unpin" }
  | { type: "dismiss/outside" }
  | { type: "escape" }
  | { type: "back" }
  | { type: "swipe"; deltaX: number; deltaY: number }
  | { type: "pause/toggle" }
  | { type: "motion/reduced"; reduced: boolean }
  | { type: "modality/set"; modality: OrbitModality }
  | { type: "scene/status"; status: OrbitSceneStatus };

export interface OrbitDerivedView {
  groupId: CapabilityId | null;
  moonSlug: string | null;
  previewSlug: string | null;
  previewPinned: boolean;
}

const SWIPE_THRESHOLD = 24;

export function groupFocusKey(groupId: CapabilityId): string {
  return `group:${groupId}`;
}

export function repositoryFocusKey(slug: string): string {
  return `repository:${slug}`;
}

export function previewFocusKey(slug: string): string {
  return `preview:${slug}`;
}

/**
 * Horizontal swipe intent. Vertical-dominant gestures and short movements are
 * not carousel swipes, so they return null and leave state untouched.
 */
export function swipeDirection(
  deltaX: number,
  deltaY: number
): OrbitSwipeDirection | null {
  if (Math.abs(deltaX) < SWIPE_THRESHOLD) return null;
  if (Math.abs(deltaY) > Math.abs(deltaX)) return null;
  return deltaX < 0 ? "next" : "previous";
}

export function adjacentCapability(
  groupId: CapabilityId,
  direction: OrbitSwipeDirection
): CapabilityId {
  const index = CAPABILITY_IDS.indexOf(groupId);
  if (index < 0) return CAPABILITY_IDS[0];
  const delta = direction === "next" ? 1 : -1;
  return CAPABILITY_IDS[
    (index + delta + CAPABILITY_IDS.length) % CAPABILITY_IDS.length
  ];
}

/**
 * Resolve the single visible group/preview from independent channels.
 * Pinned > focus moon > focus group > pointer moon > pointer group > idle.
 */
export function deriveOrbitView(state: OrbitInteractionState): OrbitDerivedView {
  if (state.pinned) {
    return {
      groupId: state.pinned.groupId,
      moonSlug: state.pinned.slug,
      previewSlug: state.pinned.slug,
      previewPinned: true,
    };
  }

  if (state.focusMoon) {
    return {
      groupId: state.focusGroup,
      moonSlug: state.focusMoon,
      previewSlug: state.focusMoon,
      previewPinned: false,
    };
  }

  if (state.focusGroup) {
    return {
      groupId: state.focusGroup,
      moonSlug: null,
      previewSlug: null,
      previewPinned: false,
    };
  }

  if (state.pointerMoon) {
    return {
      groupId: state.pointerGroup,
      moonSlug: state.pointerMoon,
      previewSlug: state.pointerMoon,
      previewPinned: false,
    };
  }

  if (state.pointerGroup) {
    return {
      groupId: state.pointerGroup,
      moonSlug: null,
      previewSlug: null,
      previewPinned: false,
    };
  }

  return {
    groupId: null,
    moonSlug: null,
    previewSlug: null,
    previewPinned: false,
  };
}

export function isMotionPaused(state: OrbitInteractionState): boolean {
  return state.motionPaused || state.reducedMotion;
}

function clearPointer(): Pick<
  OrbitInteractionState,
  "pointerGroup" | "pointerMoon"
> {
  return { pointerGroup: null, pointerMoon: null };
}

function clearInteraction(
  state: OrbitInteractionState
): OrbitInteractionState {
  return {
    ...state,
    pointerGroup: null,
    pointerMoon: null,
    focusGroup: null,
    focusMoon: null,
    pinned: null,
    focusKey: null,
  };
}

function pinTarget(
  state: OrbitInteractionState,
  source: OrbitPinSource
): OrbitPinnedPreview | null {
  const focused = state.focusMoon && state.focusGroup
    ? { groupId: state.focusGroup, slug: state.focusMoon }
    : null;
  const pointed = state.pointerMoon && state.pointerGroup
    ? { groupId: state.pointerGroup, slug: state.pointerMoon }
    : null;

  if (source === "pointer") return pointed ?? focused;
  return focused ?? pointed;
}

export function orbitReducer(
  state: OrbitInteractionState,
  action: OrbitInteractionAction
): OrbitInteractionState {
  switch (action.type) {
    case "pointer/enter-group":
      return {
        ...state,
        pointerGroup: action.groupId,
        // A new group must not inherit a previous group's moon preview.
        pointerMoon: null,
      };

    case "pointer/enter-moon":
      if (
        state.pointerGroup === action.groupId &&
        state.pointerMoon === action.slug
      ) {
        return state;
      }
      return {
        ...state,
        pointerGroup: action.groupId,
        pointerMoon: action.slug,
      };

    case "pointer/leave-moon":
      // Moving into the adjacent preview keeps the transient preview alive.
      if (action.toPreview) return state;
      return { ...state, pointerMoon: null };

    case "pointer/enter-preview":
      if (
        state.pointerGroup === action.groupId &&
        state.pointerMoon === action.slug
      ) {
        return state;
      }
      return {
        ...state,
        pointerGroup: action.groupId,
        pointerMoon: action.slug,
      };

    case "pointer/leave-preview":
      // Returning to a moon keeps the preview; leaving both clears hover.
      if (action.toMoon) return state;
      return {
        ...state,
        pointerGroup: null,
        pointerMoon: null,
      };

    case "pointer/leave-scene":
      return { ...state, ...clearPointer() };

    case "focus/group":
      return {
        ...state,
        focusGroup: action.groupId,
        focusMoon: null,
        focusKey: groupFocusKey(action.groupId),
      };

    case "focus/moon":
      return {
        ...state,
        focusGroup: action.groupId,
        focusMoon: action.slug,
        focusKey: repositoryFocusKey(action.slug),
      };

    case "focus/leave":
      return {
        ...state,
        focusGroup: null,
        focusMoon: null,
        focusKey: null,
      };

    case "pin": {
      const target = pinTarget(state, action.source);
      if (!target) return state;
      if (action.source === "keyboard") {
        return {
          ...state,
          pinned: target,
          focusGroup: target.groupId,
          focusMoon: target.slug,
          focusKey: previewFocusKey(target.slug),
        };
      }
      // Pointer pins never steal DOM focus from the current control.
      return { ...state, pinned: target };
    }

    case "unpin": {
      if (!state.pinned) return state;
      const { groupId, slug } = state.pinned;
      return {
        ...state,
        pinned: null,
        focusGroup: groupId,
        focusMoon: slug,
        pointerMoon: null,
        focusKey: repositoryFocusKey(slug),
      };
    }

    case "dismiss/outside":
      return clearInteraction(state);

    case "escape": {
      if (state.pinned) {
        const { groupId, slug } = state.pinned;
        return {
          ...state,
          ...clearPointer(),
          pinned: null,
          focusGroup: groupId,
          focusMoon: slug,
          focusKey: repositoryFocusKey(slug),
        };
      }

      if (state.focusMoon) {
        return {
          ...state,
          ...clearPointer(),
          focusMoon: null,
          focusKey: state.focusGroup
            ? groupFocusKey(state.focusGroup)
            : state.focusKey,
        };
      }

      if (state.focusGroup) {
        return {
          ...state,
          ...clearPointer(),
          focusGroup: null,
          focusMoon: null,
          // Keep the group key so the fallback can restore equivalent focus.
          focusKey: groupFocusKey(state.focusGroup),
        };
      }

      if (state.pointerGroup || state.pointerMoon) {
        return { ...state, ...clearPointer() };
      }

      return state;
    }

    case "back":
      return clearInteraction(state);

    case "swipe": {
      const direction = swipeDirection(action.deltaX, action.deltaY);
      if (!direction) return state;
      const current = state.focusGroup ?? state.pointerGroup;
      if (!current) return state;
      const groupId = adjacentCapability(current, direction);
      return {
        ...state,
        focusGroup: groupId,
        focusMoon: null,
        focusKey: groupFocusKey(groupId),
        pointerGroup: groupId,
        pointerMoon: null,
      };
    }

    case "pause/toggle":
      return { ...state, motionPaused: !state.motionPaused };

    case "motion/reduced":
      return { ...state, reducedMotion: action.reduced };

    case "modality/set":
      return { ...state, modality: action.modality };

    case "scene/status":
      // Lifecycle transitions never rewrite logical channels or focus keys.
      return { ...state, sceneStatus: action.status };

    default:
      // Includes raycast hits and any future unhandled event: no-op by design.
      return state;
  }
}