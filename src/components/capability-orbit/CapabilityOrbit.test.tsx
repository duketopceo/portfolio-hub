import { createRequire } from "node:module";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type {
  CapabilityOrbitDTO,
  CapabilityOrbitRepository,
} from "@/lib/capability-orbit";
import type { OrbitSceneStatus } from "./orbit-interaction";
import type { CapabilitySceneProps } from "./CapabilityScene";

const capability = vi.hoisted(() => ({
  memory: 8 as number | undefined,
  saveData: false,
  reduced: false,
  webgl: "gpu" as "gpu" | "software" | "none",
}));

const sceneControl = vi.hoisted(() => ({ autoReady: true }));

vi.mock("server-only", () => ({}));

vi.mock("@/lib/use-media-query", () => ({
  useMediaQuery: (query: string, serverValue = false) => {
    if (query.includes("prefers-reduced-motion")) return capability.reduced;
    if (query.includes("pointer: coarse")) return false;
    return serverValue;
  },
}));

vi.mock("@/lib/use-save-data", () => ({
  useSaveData: () => capability.saveData,
}));

vi.mock("@/lib/webgl-probe", () => ({
  probeWebGL: () => capability.webgl,
}));

vi.mock("@/lib/render-capability", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("@/lib/render-capability")>();
  return {
    ...actual,
    readDeviceMemory: () => capability.memory,
  };
});

vi.mock("@/components/scene/scene-rig", () => ({
  useFitScaleMarker: () => {},
}));

vi.mock("./CapabilityScene", async () => {
  const React = await import("react");
  const { CapabilityGroupMarker, CapabilityMoonMarker } =
    await import("./CapabilityMarkers");

  function MockCapabilityScene(props: CapabilitySceneProps) {
    const { onStatusChange } = props;
    React.useEffect(() => {
      if (sceneControl.autoReady) onStatusChange("ready");
      const ready = () => onStatusChange("ready");
      const status = (event: Event) => {
        onStatusChange((event as CustomEvent<OrbitSceneStatus>).detail);
      };
      window.addEventListener("u12-scene-ready", ready);
      window.addEventListener("u12-scene-status", status);
      return () => {
        window.removeEventListener("u12-scene-ready", ready);
        window.removeEventListener("u12-scene-status", status);
      };
    }, [onStatusChange]);

    return React.createElement(
      "div",
      {
        "data-scene-mock": "",
        "data-motion-paused": props.motionPaused ? "true" : "false",
        "data-quality": props.quality,
      },
      props.groups.map((group) =>
        React.createElement(
          "div",
          { key: group.id, "data-mock-group": group.id },
          React.createElement(CapabilityGroupMarker, {
            group,
            interactive: props.interactive,
            expanded: props.activeGroupId === group.id,
            roving: props.rovingGroupId === group.id,
            moonListId: `capability-moons-${group.id}`,
            handlers: props,
          }),
          props.activeGroupId === group.id
            ? group.moons.map((moon) =>
                React.createElement(CapabilityMoonMarker, {
                  key: moon.slug,
                  groupId: group.id,
                  moon,
                  interactive: props.interactive,
                  expanded: props.previewSlug === moon.slug,
                  previewId: "capability-repository-preview",
                  handlers: props,
                }),
              )
            : null,
        ),
      ),
    );
  }

  return { default: MockCapabilityScene };
});

import { buildCapabilityOrbit } from "@/lib/capability-orbit";
import CapabilityOrbit from "./CapabilityOrbit";
import { previewFocusKey, repositoryFocusKey } from "./orbit-interaction";

// Keep the suite in the node environment so Vitest can mock the server-only
// marker used by the DTO builder, then install a browser DOM from jsdom.
type JsdomWindow = Window & typeof globalThis;
type JsdomConstructor = new (
  html: string,
  options: { url: string; pretendToBeVisual: boolean },
) => { window: JsdomWindow };
const require = createRequire(import.meta.url);
const { JSDOM } = require("jsdom") as { JSDOM: JsdomConstructor };
const dom = new JSDOM("<!doctype html><html><body></body></html>", {
  url: "http://localhost/",
  pretendToBeVisual: true,
});
const browser = dom.window;
const domGlobals = new Set([
  "window",
  "self",
  "top",
  "parent",
  "document",
  "navigator",
  "location",
  "history",
  "Event",
  "EventTarget",
  "CustomEvent",
  "FocusEvent",
  "KeyboardEvent",
  "MouseEvent",
  "Node",
  "Element",
  "HTMLElement",
  "DocumentFragment",
  "MutationObserver",
  "getComputedStyle",
  "getSelection",
  "requestAnimationFrame",
  "cancelAnimationFrame",
]);
for (const key of Object.getOwnPropertyNames(browser)) {
  if (!domGlobals.has(key) && key in globalThis) continue;
  const descriptor = Object.getOwnPropertyDescriptor(browser, key);
  const existing = Object.getOwnPropertyDescriptor(globalThis, key);
  if (!descriptor || (existing && !existing.configurable)) continue;
  Object.defineProperty(globalThis, key, {
    ...descriptor,
    configurable: true,
  });
}
Object.defineProperties(globalThis, {
  window: { value: browser, configurable: true, writable: true },
  document: { value: browser.document, configurable: true, writable: true },
  navigator: { value: browser.navigator, configurable: true, writable: true },
});
(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

const dto: CapabilityOrbitDTO = buildCapabilityOrbit();
const firstGroup = dto.groups[0];
const secondGroup = dto.groups[1];

function pointerEvent(
  target: Element,
  type: string,
  options: {
    pointerType?: string;
    pointerId?: number;
    clientX?: number;
    clientY?: number;
    relatedTarget?: EventTarget | null;
  } = {},
) {
  const event = new Event(type, { bubbles: true, cancelable: true });
  Object.defineProperties(event, {
    pointerType: { value: options.pointerType ?? "mouse" },
    pointerId: { value: options.pointerId ?? 1 },
    clientX: { value: options.clientX ?? 0 },
    clientY: { value: options.clientY ?? 0 },
    relatedTarget: { value: options.relatedTarget ?? null },
  });
  target.dispatchEvent(event);
}

describe("CapabilityOrbit", () => {
  let container: HTMLDivElement;
  let root: Root | null = null;

  const sceneTree = () =>
    container.querySelector<HTMLElement>('[data-tree="scene"]');
  const fallbackTree = () =>
    container.querySelector<HTMLElement>('[data-tree="fallback"]');
  const groupMarker = (id: string) =>
    container.querySelector<HTMLButtonElement>(
      `[data-tree="scene"] [data-orbit-group="${id}"]`,
    );
  const moonMarker = (slug: string) =>
    container.querySelector<HTMLButtonElement>(
      `[data-tree="scene"] [data-orbit-moon="${slug}"]`,
    );
  const preview = () =>
    container.querySelector<HTMLElement>("[data-repository-preview]");
  const closeButton = () =>
    container.querySelector<HTMLButtonElement>(
      "[data-repository-preview] button",
    );

  async function settle() {
    await act(async () => {
      await Promise.resolve();
    });
  }

  async function mount(data: CapabilityOrbitDTO = dto) {
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    await act(async () => {
      root?.render(<CapabilityOrbit data={data} />);
    });
    await settle();
  }

  async function focus(element: HTMLElement | null) {
    expect(element).not.toBeNull();
    await act(async () => {
      element?.focus();
    });
    await settle();
  }

  async function key(element: Element | null, value: string) {
    expect(element).not.toBeNull();
    await act(async () => {
      element?.dispatchEvent(
        new KeyboardEvent("keydown", {
          key: value,
          bubbles: true,
          cancelable: true,
        }),
      );
    });
    await settle();
  }

  async function pointer(
    target: Element | null,
    type: string,
    options: Parameters<typeof pointerEvent>[2] = {},
  ) {
    expect(target).not.toBeNull();
    await act(async () => {
      if (target) pointerEvent(target, type, options);
    });
    await settle();
  }

  async function sceneStatus(status: OrbitSceneStatus) {
    await act(async () => {
      window.dispatchEvent(
        new CustomEvent<OrbitSceneStatus>("u12-scene-status", {
          detail: status,
        }),
      );
    });
    await settle();
  }

  async function sceneReady() {
    await act(async () => {
      window.dispatchEvent(new Event("u12-scene-ready"));
    });
    await settle();
  }

  async function activateMoonWithKeyboard(slug: string) {
    const group = dto.groups.find((candidate) =>
      candidate.moons.some((moon) => moon.slug === slug),
    );
    expect(group).toBeDefined();
    await focus(groupMarker(group?.id ?? ""));
    await focus(moonMarker(slug));
    await key(moonMarker(slug), "Enter");
  }

  beforeEach(() => {
    capability.memory = 8;
    capability.saveData = false;
    capability.reduced = false;
    capability.webgl = "gpu";
    sceneControl.autoReady = true;
    window.history.replaceState({}, "", "/");
  });

  afterEach(() => {
    if (root) {
      act(() => root?.unmount());
      root = null;
    }
    container?.remove();
    vi.restoreAllMocks();
  });

  it("server-renders seven groups and all 36 repository links with no canvas", () => {
    const host = document.createElement("div");
    host.innerHTML = renderToString(<CapabilityOrbit data={dto} />);
    expect(host.querySelectorAll("[data-fallback-group]")).toHaveLength(7);
    expect(
      host.querySelectorAll('a[data-focus-key^="repository:"]'),
    ).toHaveLength(36);
    expect(host.querySelectorAll('[data-tree="fallback"]')).toHaveLength(1);
    expect(host.querySelectorAll("canvas")).toHaveLength(0);
    expect(host.querySelector('[data-tree="scene"]')).toBeNull();
  });

  it("exposes navigator analytics on group, moon, and dossier controls", async () => {
    await mount();

    const groupButton = groupMarker(firstGroup.id);
    expect(groupButton?.getAttribute("data-umami-event")).toBe("group-select");
    expect(groupButton?.getAttribute("data-umami-event-group")).toBe(
      firstGroup.id,
    );

    await focus(groupButton);
    const moon = firstGroup.moons[0];
    const moonButton = moonMarker(moon.slug);
    expect(moonButton?.getAttribute("data-umami-event")).toBe("preview-open");
    expect(moonButton?.getAttribute("data-umami-event-slug")).toBe(moon.slug);
    expect(moonButton?.getAttribute("data-umami-event-group")).toBe(
      firstGroup.id,
    );

    await key(moonButton, "Enter");
    const dossierAction = preview()?.querySelector<HTMLAnchorElement>(
      'a[data-umami-event="moon-open"]',
    );
    expect(dossierAction).not.toBeNull();
    expect(dossierAction?.getAttribute("data-umami-event-slug")).toBe(
      moon.slug,
    );
    expect(dossierAction?.getAttribute("data-umami-event-group")).toBe(
      firstGroup.id,
    );
    expect(
      preview()?.querySelectorAll('a[data-umami-event="moon-open"]'),
    ).toHaveLength(1);
  });

  it("leaves non-dossier preview actions without moon-open analytics", async () => {
    const target = dto.groups
      .flatMap((group) =>
        group.moons.map((moon) => ({ group, moon })),
      )
      .find(({ moon }) =>
        moon.actions.some((action) => action.kind !== "dossier"),
      );
    expect(target).toBeDefined();
    if (!target) return;
    const action = target.moon.actions.find(
      (candidate) => candidate.kind !== "dossier",
    );
    expect(action).toBeDefined();
    if (!action) return;

    await mount();
    await focus(groupMarker(target.group.id));
    const moonButton = moonMarker(target.moon.slug);
    await focus(moonButton);
    await key(moonButton, "Enter");

    const renderedAction = Array.from(
      preview()?.querySelectorAll<HTMLAnchorElement>("a") ?? [],
    ).find((candidate) => candidate.textContent === action.label);
    expect(renderedAction).toBeDefined();
    expect(renderedAction?.hasAttribute("data-umami-event")).toBe(false);
    expect(renderedAction?.hasAttribute("data-umami-event-slug")).toBe(false);
    expect(renderedAction?.hasAttribute("data-umami-event-group")).toBe(false);
  });

  it("swaps to the scene after a first frame, keeps one fallback, and hides it inert", async () => {
    await mount();
    expect(sceneTree()).not.toBeNull();
    expect(sceneTree()?.getAttribute("aria-hidden")).toBe("false");
    expect(sceneTree()?.hasAttribute("inert")).toBe(false);
    expect(fallbackTree()?.hidden).toBe(true);
    expect(fallbackTree()?.hasAttribute("inert")).toBe(true);
    expect(container.querySelectorAll('[data-tree="fallback"]')).toHaveLength(
      1,
    );
    expect(
      container.querySelectorAll('a[data-focus-key^="repository:"]'),
    ).toHaveLength(36);
    expect(
      container.querySelectorAll('[data-tree="scene"] canvas'),
    ).toHaveLength(0);
  });

  it("transfers focus across hydration and context loss with stable keys", async () => {
    sceneControl.autoReady = false;
    await mount();
    expect(fallbackTree()?.hidden).toBe(false);

    const fallbackMoon = container.querySelector<HTMLElement>(
      `[data-tree="fallback"] [data-focus-key="${repositoryFocusKey(
        firstGroup.moons[0].slug,
      )}"]`,
    );
    expect(sceneTree()?.getAttribute("aria-hidden")).toBe("true");
    expect(sceneTree()?.hasAttribute("inert")).toBe(true);
    await focus(fallbackMoon);
    await sceneReady();

    const sceneMoon = moonMarker(firstGroup.moons[0].slug);
    expect(sceneMoon).not.toBeNull();
    expect(document.activeElement).toBe(sceneMoon);
    expect(
      (document.activeElement as HTMLElement).getAttribute("data-focus-key"),
    ).toBe(repositoryFocusKey(firstGroup.moons[0].slug));

    await focus(moonMarker(firstGroup.moons[1].slug));
    await sceneStatus("context-lost");
    expect(sceneTree()?.getAttribute("aria-hidden")).toBe("true");
    expect(sceneTree()?.hasAttribute("inert")).toBe(true);
    expect(fallbackTree()?.hidden).toBe(false);
    expect(
      (document.activeElement as HTMLElement).getAttribute("data-focus-key"),
    ).toBe(repositoryFocusKey(firstGroup.moons[1].slug));
    expect(fallbackTree()?.contains(document.activeElement)).toBe(true);

    await sceneStatus("ready");
    expect(sceneTree()?.getAttribute("aria-hidden")).toBe("false");
    expect(sceneTree()?.hasAttribute("inert")).toBe(false);
    expect(
      (document.activeElement as HTMLElement).getAttribute("data-focus-key"),
    ).toBe(repositoryFocusKey(firstGroup.moons[1].slug));
    expect(sceneTree()?.contains(document.activeElement)).toBe(true);
  });

  it("uses one roving group stop with arrows, Home, and End", async () => {
    await mount();
    await focus(groupMarker(firstGroup.id));
    expect(groupMarker(firstGroup.id)?.tabIndex).toBe(0);
    expect(groupMarker(secondGroup.id)?.tabIndex).toBe(-1);

    await key(groupMarker(firstGroup.id), "ArrowRight");
    expect(document.activeElement).toBe(groupMarker(secondGroup.id));
    expect(groupMarker(secondGroup.id)?.tabIndex).toBe(0);
    expect(groupMarker(firstGroup.id)?.tabIndex).toBe(-1);

    await key(groupMarker(secondGroup.id), "End");
    const last = dto.groups[dto.groups.length - 1];
    expect(document.activeElement).toBe(groupMarker(last.id));

    await key(groupMarker(last.id), "Home");
    expect(document.activeElement).toBe(groupMarker(firstGroup.id));

    await key(groupMarker(firstGroup.id), "ArrowUp");
    expect(document.activeElement).toBe(groupMarker(last.id));
  });

  it("places active moons immediately after their group in the Tab order", async () => {
    await mount();
    await focus(groupMarker(firstGroup.id));
    const group = groupMarker(firstGroup.id);
    const moon = moonMarker(firstGroup.moons[0].slug);
    expect(group).not.toBeNull();
    expect(moon).not.toBeNull();
    const position = group?.compareDocumentPosition(moon as Node);
    expect(
      position && position & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    const otherGroup = groupMarker(secondGroup.id);
    const otherPosition = moon?.compareDocumentPosition(otherGroup as Node);
    expect(
      otherPosition && otherPosition & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it("pins from Enter, focuses the first action, and unwinds Escape one level", async () => {
    await mount();
    const slug = firstGroup.moons[0].slug;
    await activateMoonWithKeyboard(slug);

    expect(preview()?.getAttribute("data-preview-pinned")).toBe("true");
    expect(
      container.querySelectorAll("[data-repository-preview]"),
    ).toHaveLength(1);
    expect(
      (document.activeElement as HTMLElement).getAttribute("data-focus-key"),
    ).toBe(previewFocusKey(slug));

    await key(document.activeElement, "Escape");
    expect(preview()).toBeNull();
    expect(document.activeElement).toBe(moonMarker(slug));

    await key(document.activeElement, "Escape");
    expect(preview()).toBeNull();
    expect(document.activeElement).toBe(groupMarker(firstGroup.id));

    await key(document.activeElement, "Escape");
    expect(document.activeElement).toBe(
      container.querySelector<HTMLElement>("[data-orbit-ring]"),
    );
  });

  it("closes with the visible Close control and restores the invoking moon", async () => {
    await mount();
    const slug = firstGroup.moons[0].slug;
    await activateMoonWithKeyboard(slug);
    expect(preview()).not.toBeNull();

    const close = closeButton();
    expect(close?.textContent).toBe("Close");
    await act(async () => {
      close?.click();
    });
    await settle();

    expect(preview()).toBeNull();
    expect(document.activeElement).toBe(moonMarker(slug));
  });

  it("keeps pointer and focus independent and never dismisses a pin on leave", async () => {
    await mount();
    await focus(groupMarker(firstGroup.id));
    await pointer(groupMarker(secondGroup.id), "pointerover");
    expect(document.activeElement).toBe(groupMarker(firstGroup.id));

    await activateMoonWithKeyboard(firstGroup.moons[0].slug);
    const pinnedPreview = preview();
    expect(pinnedPreview?.getAttribute("data-preview-pinned")).toBe("true");

    await pointer(groupMarker(secondGroup.id), "pointerover");
    await pointer(sceneTree(), "pointerout", {
      relatedTarget: document.body,
    });
    expect(preview()).toBe(pinnedPreview);
    expect(preview()?.getAttribute("data-preview-pinned")).toBe("true");
    expect(document.activeElement).not.toBe(document.body);
  });

  it("dismisses on outside pointerdown without preventing the outside action", async () => {
    await mount();
    await activateMoonWithKeyboard(firstGroup.moons[0].slug);
    expect(preview()).not.toBeNull();

    const outside = new MouseEvent("pointerdown", {
      bubbles: true,
      cancelable: true,
    });
    let notPrevented = false;
    await act(async () => {
      notPrevented = document.body.dispatchEvent(outside);
    });
    await settle();
    expect(notPrevented).toBe(true);
    expect(preview()).toBeNull();
  });

  it("suppresses synthetic mouse after touch and keeps vertical swipes scrolling", async () => {
    await mount();
    const stage = container.querySelector<HTMLElement>("[data-orbit-ring]");
    expect(stage).not.toBeNull();

    await act(async () => {
      if (!stage) return;
      const touchStart = new Event("touchstart", {
        bubbles: true,
        cancelable: true,
      });
      Object.defineProperty(touchStart, "touches", {
        value: [{ clientX: 200, clientY: 100, identifier: 7 }],
      });
      stage.dispatchEvent(touchStart);
      pointerEvent(stage, "pointerdown", {
        pointerType: "touch",
        pointerId: 7,
        clientX: 200,
        clientY: 100,
      });
    });
    await settle();

    await pointer(groupMarker(secondGroup.id), "pointerover");
    expect(moonMarker(secondGroup.moons[0].slug)).toBeNull();

    const now = Date.now();
    vi.spyOn(Date, "now").mockReturnValue(now + 900);
    await pointer(groupMarker(secondGroup.id), "pointerover");
    expect(moonMarker(secondGroup.moons[0].slug)).not.toBeNull();
  });

  it("changes planets on horizontal swipes but not vertical-dominant gestures", async () => {
    await mount();
    await focus(groupMarker(firstGroup.id));
    const stage = container.querySelector<HTMLElement>("[data-orbit-ring]");

    await act(async () => {
      if (!stage) return;
      pointerEvent(stage, "pointerdown", {
        pointerType: "touch",
        pointerId: 3,
        clientX: 220,
        clientY: 100,
      });
      pointerEvent(stage, "pointerup", {
        pointerType: "touch",
        pointerId: 3,
        clientX: 100,
        clientY: 105,
      });
    });
    await settle();
    expect(document.activeElement).toBe(groupMarker(secondGroup.id));

    const vertical = new Event("pointerup", {
      bubbles: true,
      cancelable: true,
    });
    Object.defineProperties(vertical, {
      pointerType: { value: "touch" },
      pointerId: { value: 4 },
      clientX: { value: 110 },
      clientY: { value: 220 },
    });
    await act(async () => {
      if (!stage) return;
      pointerEvent(stage, "pointerdown", {
        pointerType: "touch",
        pointerId: 4,
        clientX: 200,
        clientY: 100,
      });
      stage.dispatchEvent(vertical);
    });
    await settle();
    expect(document.activeElement).toBe(groupMarker(secondGroup.id));
    expect(vertical.defaultPrevented).toBe(false);
  });

  it("pauses only autonomous motion", async () => {
    await mount();
    const pause = container.querySelector<HTMLButtonElement>(
      "button[aria-pressed]",
    );
    expect(pause?.textContent).toBe("Pause motion");
    await act(async () => {
      pause?.click();
    });
    await settle();
    expect(
      container
        .querySelector("[data-capability-orbit]")
        ?.getAttribute("data-motion-paused"),
    ).toBe("true");
    expect(
      container
        .querySelector("[data-scene-mock]")
        ?.getAttribute("data-motion-paused"),
    ).toBe("true");
    expect(pause?.textContent).toBe("Resume motion");
  });

  it.each([
    {
      memory: 2 as number | undefined,
      saveData: false,
      reduced: false,
      webgl: "gpu" as const,
    },
    {
      memory: 8 as number | undefined,
      saveData: true,
      reduced: false,
      webgl: "gpu" as const,
    },
    {
      memory: 8 as number | undefined,
      saveData: false,
      reduced: true,
      webgl: "gpu" as const,
    },
    {
      memory: 8 as number | undefined,
      saveData: false,
      reduced: false,
      webgl: "none" as const,
    },
  ])(
    "keeps the no-canvas fallback for hard capability gates %o",
    async (input) => {
      capability.memory = input.memory;
      capability.saveData = input.saveData;
      capability.reduced = input.reduced;
      capability.webgl = input.webgl;
      await mount();
      const host = container.querySelector("[data-capability-orbit]");
      expect(host?.getAttribute("data-scene-mode")).toBe("static");
      expect(sceneTree()).toBeNull();
      expect(fallbackTree()?.hidden).toBe(false);
      expect(container.querySelector("canvas")).toBeNull();
    },
  );

  it("uses lite for unknown memory and reports quality", async () => {
    capability.memory = undefined;
    await mount();
    const host = container.querySelector("[data-capability-orbit]");
    expect(host?.getAttribute("data-scene-mode")).toBe("lite");
    expect(
      container
        .querySelector("[data-scene-mock]")
        ?.getAttribute("data-quality"),
    ).toBe("lite");
  });

  it("keeps private previews to dossier actions and the public-scope registry exit", async () => {
    await mount();
    const privateGroup = dto.groups.find((group) =>
      group.moons.some((moon) => moon.private),
    );
    const privateMoon = privateGroup?.moons.find((moon) => moon.private);
    expect(privateGroup).toBeDefined();
    expect(privateMoon).toBeDefined();
    await activateMoonWithKeyboard(
      (privateMoon as CapabilityOrbitRepository).slug,
    );

    const card = preview();
    expect(card?.textContent).toContain("Private source");
    const actionLinks = [
      ...(card?.querySelectorAll<HTMLAnchorElement>("a") ?? []),
    ];
    expect(actionLinks.map((link) => link.textContent)).toEqual([
      "Open case study",
      privateGroup?.registry.label,
    ]);
    expect(card?.textContent).not.toContain("View source");
    expect(card?.textContent).not.toContain("Open production");
    expect(card?.textContent).not.toContain("Open demo");
  });
});
