import { describe, expect, it } from "vitest";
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
  type OrbitInteractionAction,
  type OrbitInteractionState,
} from "./orbit-interaction";

function run(
  state: OrbitInteractionState,
  ...actions: OrbitInteractionAction[]
): OrbitInteractionState {
  return actions.reduce(orbitReducer, state);
}

const focusedMoon = run(initialOrbitInteractionState, {
  type: "focus/moon",
  groupId: "evals-routing",
  slug: "orchestral",
});

const pinnedFromKeyboard = run(
  initialOrbitInteractionState,
  { type: "focus/moon", groupId: "evals-routing", slug: "orchestral" },
  { type: "pin", source: "keyboard" }
);

describe("stable focus keys", () => {
  it("uses stable group, repository, and preview keys", () => {
    expect(groupFocusKey("evals-routing")).toBe("group:evals-routing");
    expect(repositoryFocusKey("orchestral")).toBe("repository:orchestral");
    expect(previewFocusKey("orchestral")).toBe("preview:orchestral");
    expect(groupFocusKey("evals-routing")).not.toBe(groupFocusKey("retrieval-memory"));
    expect(repositoryFocusKey("orchestral")).not.toBe(previewFocusKey("orchestral"));
  });
});

describe("derived visible group and preview", () => {
  it("starts idle", () => {
    expect(deriveOrbitView(initialOrbitInteractionState)).toEqual({
      groupId: null,
      moonSlug: null,
      previewSlug: null,
      previewPinned: false,
    });
  });

  it("uses the pointer group when there is no focus target", () => {
    const state = run(initialOrbitInteractionState, {
      type: "pointer/enter-group",
      groupId: "retrieval-memory",
    });
    expect(deriveOrbitView(state)).toEqual({
      groupId: "retrieval-memory",
      moonSlug: null,
      previewSlug: null,
      previewPinned: false,
    });
  });

  it("opens a transient preview from a hovered moon", () => {
    const state = run(initialOrbitInteractionState, {
      type: "pointer/enter-moon",
      groupId: "retrieval-memory",
      slug: "kurultai",
    });
    expect(deriveOrbitView(state)).toEqual({
      groupId: "retrieval-memory",
      moonSlug: "kurultai",
      previewSlug: "kurultai",
      previewPinned: false,
    });
  });

  it("lets focus win over pointer, keeping the focused control mounted", () => {
    const state = run(
      initialOrbitInteractionState,
      { type: "focus/moon", groupId: "evals-routing", slug: "orchestral" },
      { type: "pointer/enter-group", groupId: "agents-computer-use" },
      { type: "pointer/enter-moon", groupId: "agents-computer-use", slug: "khan" }
    );
    expect(deriveOrbitView(state)).toEqual({
      groupId: "evals-routing",
      moonSlug: "orchestral",
      previewSlug: "orchestral",
      previewPinned: false,
    });
    expect(state.focusKey).toBe(repositoryFocusKey("orchestral"));
  });

  it("keeps a pinned preview visible over both focus and pointer", () => {
    const state = run(
      pinnedFromKeyboard,
      { type: "focus/moon", groupId: "agents-computer-use", slug: "khan" },
      { type: "pointer/enter-moon", groupId: "hardware-sim", slug: "homelab" }
    );
    expect(deriveOrbitView(state)).toEqual({
      groupId: "evals-routing",
      moonSlug: "orchestral",
      previewSlug: "orchestral",
      previewPinned: true,
    });
  });
});

describe("pointer and focus channels", () => {
  it("replaces the pointer group and clears a stale pointer preview on adjacent hover", () => {
    const state = run(
      initialOrbitInteractionState,
      { type: "pointer/enter-moon", groupId: "evals-routing", slug: "orchestral" },
      { type: "pointer/enter-group", groupId: "retrieval-memory" }
    );
    expect(state.pointerGroup).toBe("retrieval-memory");
    expect(state.pointerMoon).toBeNull();
    expect(state.focusGroup).toBeNull();
    expect(state.focusMoon).toBeNull();
  });

  it("clears only pointer state when the pointer leaves the navigator", () => {
    const state = run(
      pinnedFromKeyboard,
      { type: "pointer/enter-group", groupId: "hardware-sim" },
      { type: "pointer/enter-moon", groupId: "hardware-sim", slug: "homelab" },
      { type: "pointer/leave-scene" }
    );
    expect(state.pointerGroup).toBeNull();
    expect(state.pointerMoon).toBeNull();
    expect(state.focusGroup).toBe("evals-routing");
    expect(state.focusMoon).toBe("orchestral");
    expect(state.pinned).toEqual({ groupId: "evals-routing", slug: "orchestral" });
  });

  it("focuses a group without clearing pointer or pinned channels", () => {
    const state = run(
      pinnedFromKeyboard,
      { type: "pointer/enter-group", groupId: "mobile-apps" },
      { type: "focus/group", groupId: "platforms-web" }
    );
    expect(state.focusGroup).toBe("platforms-web");
    expect(state.focusMoon).toBeNull();
    expect(state.focusKey).toBe(groupFocusKey("platforms-web"));
    expect(state.pointerGroup).toBe("mobile-apps");
    expect(state.pinned).toEqual({ groupId: "evals-routing", slug: "orchestral" });
  });

  it("clears focus channels on focus leave but preserves a pinned preview", () => {
    const state = orbitReducer(pinnedFromKeyboard, { type: "focus/leave" });
    expect(state.focusGroup).toBeNull();
    expect(state.focusMoon).toBeNull();
    expect(state.focusKey).toBeNull();
    expect(state.pinned).toEqual({ groupId: "evals-routing", slug: "orchestral" });
    expect(deriveOrbitView(state).previewPinned).toBe(true);
  });
});

describe("preview corridor and pinning", () => {
  it("keeps a transient preview open while moving moon -> preview -> moon without a timeout", () => {
    const hovered = run(initialOrbitInteractionState, {
      type: "pointer/enter-moon",
      groupId: "retrieval-memory",
      slug: "kurultai",
    });
    const leavingTowardPreview = orbitReducer(hovered, {
      type: "pointer/leave-moon",
      toPreview: true,
    });
    expect(leavingTowardPreview).toBe(hovered);

    const inPreview = orbitReducer(leavingTowardPreview, {
      type: "pointer/enter-preview",
      groupId: "retrieval-memory",
      slug: "kurultai",
    });
    expect(deriveOrbitView(inPreview).previewSlug).toBe("kurultai");

    const backToMoon = orbitReducer(inPreview, {
      type: "pointer/leave-preview",
      toMoon: true,
    });
    expect(backToMoon).toBe(inPreview);

    const left = orbitReducer(inPreview, { type: "pointer/leave-preview" });
    expect(left.pointerMoon).toBeNull();
    expect(left.pointerGroup).toBeNull();
    expect(deriveOrbitView(left).previewSlug).toBeNull();
  });

  it("reuses pointer state while the same moon or preview stays hovered", () => {
    const hovered = run(initialOrbitInteractionState, {
      type: "pointer/enter-moon",
      groupId: "retrieval-memory",
      slug: "kurultai",
    });
    expect(
      orbitReducer(hovered, {
        type: "pointer/enter-moon",
        groupId: "retrieval-memory",
        slug: "kurultai",
      })
    ).toBe(hovered);
    expect(
      orbitReducer(hovered, {
        type: "pointer/enter-preview",
        groupId: "retrieval-memory",
        slug: "kurultai",
      })
    ).toBe(hovered);
  });

  it("pins a hovered preview without moving DOM focus", () => {
    const hovered = run(initialOrbitInteractionState, {
      type: "pointer/enter-moon",
      groupId: "retrieval-memory",
      slug: "kurultai",
    });
    const pinned = orbitReducer(hovered, { type: "pin", source: "pointer" });
    expect(pinned.pinned).toEqual({ groupId: "retrieval-memory", slug: "kurultai" });
    expect(pinned.focusGroup).toBeNull();
    expect(pinned.focusMoon).toBeNull();
    expect(pinned.focusKey).toBeNull();
    expect(deriveOrbitView(pinned).previewPinned).toBe(true);
  });

  it("pins from the keyboard and moves the stable focus key to the preview", () => {
    expect(pinnedFromKeyboard.pinned).toEqual({
      groupId: "evals-routing",
      slug: "orchestral",
    });
    expect(pinnedFromKeyboard.focusMoon).toBe("orchestral");
    expect(pinnedFromKeyboard.focusKey).toBe(previewFocusKey("orchestral"));
  });

  it("does nothing when pin is requested with no preview target", () => {
    expect(orbitReducer(initialOrbitInteractionState, { type: "pin", source: "pointer" })).toBe(
      initialOrbitInteractionState
    );
  });

  it("unpins explicitly and restores the invoking moon's transient preview", () => {
    const state = run(
      pinnedFromKeyboard,
      { type: "pointer/enter-moon", groupId: "evals-routing", slug: "argus" },
      { type: "unpin" }
    );
    expect(state.pinned).toBeNull();
    expect(state.focusKey).toBe(repositoryFocusKey("orchestral"));
    expect(state.focusGroup).toBe("evals-routing");
    expect(state.focusMoon).toBe("orchestral");
    expect(state.pointerMoon).toBeNull();
    expect(deriveOrbitView(state)).toEqual({
      groupId: "evals-routing",
      moonSlug: "orchestral",
      previewSlug: "orchestral",
      previewPinned: false,
    });
  });

  it("pins the pointer target even when keyboard focus is elsewhere", () => {
    const state = run(
      initialOrbitInteractionState,
      { type: "focus/moon", groupId: "evals-routing", slug: "orchestral" },
      { type: "pointer/enter-moon", groupId: "hardware-sim", slug: "homelab" },
      { type: "pin", source: "pointer" }
    );
    expect(state.pinned).toEqual({ groupId: "hardware-sim", slug: "homelab" });
    expect(state.focusMoon).toBe("orchestral");
    expect(deriveOrbitView(state)).toEqual({
      groupId: "hardware-sim",
      moonSlug: "homelab",
      previewSlug: "homelab",
      previewPinned: true,
    });
  });

  it("dismisses a pinned preview on outside dismissal", () => {
    const state = orbitReducer(pinnedFromKeyboard, { type: "dismiss/outside" });
    expect(state.pinned).toBeNull();
    expect(state.focusGroup).toBeNull();
    expect(state.focusMoon).toBeNull();
    expect(state.pointerGroup).toBeNull();
    expect(state.pointerMoon).toBeNull();
    expect(deriveOrbitView(state).groupId).toBeNull();
  });

  it("does not dismiss a pinned preview when the pointer explores elsewhere", () => {
    const state = run(pinnedFromKeyboard, {
      type: "pointer/enter-group",
      groupId: "agents-computer-use",
    });
    expect(state.pinned).toEqual({ groupId: "evals-routing", slug: "orchestral" });
    expect(deriveOrbitView(state).previewPinned).toBe(true);
  });
});

describe("Escape, back, and swipe", () => {
  it("unwinds pinned preview -> moon -> planet -> ring while restoring stable focus", () => {
    const first = orbitReducer(pinnedFromKeyboard, { type: "escape" });
    expect(first.pinned).toBeNull();
    expect(first.focusGroup).toBe("evals-routing");
    expect(first.focusMoon).toBe("orchestral");
    expect(first.focusKey).toBe(repositoryFocusKey("orchestral"));
    expect(first.pointerGroup).toBeNull();
    expect(first.pointerMoon).toBeNull();

    const second = orbitReducer(first, { type: "escape" });
    expect(second.focusGroup).toBe("evals-routing");
    expect(second.focusMoon).toBeNull();
    expect(second.focusKey).toBe(groupFocusKey("evals-routing"));
    expect(deriveOrbitView(second).previewSlug).toBeNull();

    const third = orbitReducer(second, { type: "escape" });
    expect(third.focusGroup).toBeNull();
    expect(third.focusMoon).toBeNull();
    expect(third.focusKey).toBe(groupFocusKey("evals-routing"));
    expect(deriveOrbitView(third).groupId).toBeNull();
  });

  it("Escape from a pointer-pinned preview returns focus to its moon", () => {
    const state = run(
      initialOrbitInteractionState,
      { type: "pointer/enter-moon", groupId: "retrieval-memory", slug: "kurultai" },
      { type: "pin", source: "pointer" },
      { type: "escape" }
    );
    expect(state.pinned).toBeNull();
    expect(state.focusGroup).toBe("retrieval-memory");
    expect(state.focusMoon).toBe("kurultai");
    expect(state.focusKey).toBe(repositoryFocusKey("kurultai"));
  });

  it("back returns to all groups", () => {
    const state = orbitReducer(pinnedFromKeyboard, { type: "back" });
    expect(state.pinned).toBeNull();
    expect(state.focusGroup).toBeNull();
    expect(state.focusMoon).toBeNull();
    expect(state.pointerGroup).toBeNull();
    expect(state.pointerMoon).toBeNull();
    expect(deriveOrbitView(state).groupId).toBeNull();
  });

  it("ignores vertical-dominant swipes and does not change state", () => {
    expect(swipeDirection(10, 80)).toBeNull();
    expect(swipeDirection(10, 10)).toBeNull();
    expect(swipeDirection(0, 0)).toBeNull();
    const state = run(initialOrbitInteractionState, {
      type: "focus/group",
      groupId: "evals-routing",
    });
    expect(
      orbitReducer(state, { type: "swipe", deltaX: 10, deltaY: 80 })
    ).toBe(state);
  });

  it("moves to adjacent planets for horizontal swipes", () => {
    expect(swipeDirection(80, 10)).toBe("previous");
    expect(swipeDirection(-80, 10)).toBe("next");

    const state = run(initialOrbitInteractionState, {
      type: "focus/group",
      groupId: "evals-routing",
    });
    const next = orbitReducer(state, { type: "swipe", deltaX: -80, deltaY: 10 });
    expect(next.focusGroup).toBe("retrieval-memory");
    expect(next.pointerGroup).toBe("retrieval-memory");
    expect(next.focusKey).toBe(groupFocusKey("retrieval-memory"));
    expect(deriveOrbitView(next).groupId).toBe("retrieval-memory");
  });

  it("wraps swipes across the ring", () => {
    const hardware = run(initialOrbitInteractionState, {
      type: "focus/group",
      groupId: "hardware-sim",
    });
    expect(
      orbitReducer(hardware, { type: "swipe", deltaX: -80, deltaY: 0 }).focusGroup
    ).toBe("evals-routing");
    expect(
      orbitReducer(hardware, { type: "swipe", deltaX: 80, deltaY: 0 }).focusGroup
    ).toBe("mobile-apps");
    expect(adjacentCapability("hardware-sim", "next")).toBe("evals-routing");
    expect(adjacentCapability("evals-routing", "previous")).toBe("hardware-sim");
  });
});

describe("motion, modality, and scene lifecycle", () => {
  it("toggles autonomous motion without touching camera or logical state", () => {
    const state = orbitReducer(focusedMoon, { type: "pause/toggle" });
    expect(state.motionPaused).toBe(true);
    expect(state.focusGroup).toBe(focusedMoon.focusGroup);
    expect(state.focusMoon).toBe(focusedMoon.focusMoon);
    expect(state.focusKey).toBe(focusedMoon.focusKey);
    expect(deriveOrbitView(state)).toEqual(deriveOrbitView(focusedMoon));

    const unpaused = orbitReducer(state, { type: "pause/toggle" });
    expect(unpaused.motionPaused).toBe(false);
  });

  it("combines reduced motion with the user pause without losing logical state", () => {
    const reduced = orbitReducer(focusedMoon, { type: "motion/reduced", reduced: true });
    expect(reduced.reducedMotion).toBe(true);
    expect(reduced.motionPaused).toBe(false);
    expect(isMotionPaused(reduced)).toBe(true);
    expect(reduced.focusGroup).toBe("evals-routing");
    expect(reduced.focusMoon).toBe("orchestral");
    expect(reduced.focusKey).toBe(repositoryFocusKey("orchestral"));

    const userPaused = orbitReducer(reduced, { type: "pause/toggle" });
    const unreduced = orbitReducer(userPaused, { type: "motion/reduced", reduced: false });
    expect(unreduced.reducedMotion).toBe(false);
    expect(unreduced.motionPaused).toBe(true);
    expect(isMotionPaused(unreduced)).toBe(true);
  });

  it("sets modality independently", () => {
    const state = orbitReducer(initialOrbitInteractionState, {
      type: "modality/set",
      modality: "touch",
    });
    expect(state.modality).toBe("touch");
    expect({ ...state, modality: "pointer" }).toEqual(initialOrbitInteractionState);
  });

  it("preserves logical group and preview across context loss with equivalent fallback focus", () => {
    const lost = orbitReducer(pinnedFromKeyboard, {
      type: "scene/status",
      status: "context-lost",
    });
    expect(lost.sceneStatus).toBe("context-lost");
    expect(lost.focusGroup).toBe("evals-routing");
    expect(lost.focusMoon).toBe("orchestral");
    expect(lost.pinned).toEqual({ groupId: "evals-routing", slug: "orchestral" });
    expect(lost.focusKey).toBe(previewFocusKey("orchestral"));
    expect(deriveOrbitView(lost)).toEqual(deriveOrbitView(pinnedFromKeyboard));
  });

  it("restores equivalent group fallback focus when only a planet is focused", () => {
    const focused = run(initialOrbitInteractionState, {
      type: "focus/group",
      groupId: "platforms-web",
    });
    const fallback = orbitReducer(focused, {
      type: "scene/status",
      status: "fallback",
    });
    expect(fallback.focusKey).toBe(groupFocusKey("platforms-web"));
    expect(fallback.focusGroup).toBe("platforms-web");
  });

  it("ignores non-reducer raycast events", () => {
    const raycast = { type: "raycast/hover", slug: "khan" } as unknown as OrbitInteractionAction;
    expect(orbitReducer(initialOrbitInteractionState, raycast)).toBe(
      initialOrbitInteractionState
    );
  });
});