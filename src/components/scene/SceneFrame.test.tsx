// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const frameState = vi.hoisted(() => ({
  callbacks: new Set<(state: unknown, dt: number) => void>(),
  invalidate: () => {},
}));

const mediaState = vi.hoisted(() => ({ reduced: false }));
const probeState = vi.hoisted(() => ({
  tier: "gpu" as "gpu" | "software" | "none",
}));
const canvasState = vi.hoisted(() => ({
  eventSource: undefined as HTMLElement | undefined,
  events: undefined as
    | ((store: unknown) => {
        compute?: (
          event: MouseEvent,
          state: {
            pointer: { set: (x: number, y: number) => void };
            raycaster: {
              setFromCamera: (pointer: unknown, camera: unknown) => void;
            };
            camera: unknown;
            events: { connected?: HTMLElement };
          },
          previous?: unknown,
        ) => void;
      })
    | undefined,
}));

vi.mock("@react-three/fiber", async () => {
  const React = await import("react");
  return {
    Canvas: ({
      children,
      onCreated,
      frameloop,
      dpr,
      gl,
      events,
      eventSource,
    }: {
      children?: React.ReactNode;
      onCreated?: (state: unknown) => void;
      frameloop?: string;
      dpr?: number | [number, number];
      gl?: {
        powerPreference?: string;
        preserveDrawingBuffer?: boolean;
      };
      events?: typeof canvasState.events;
      eventSource?: HTMLElement;
    }) => {
      canvasState.eventSource = eventSource;
      canvasState.events = events;
      React.useEffect(() => {
        onCreated?.({
          gl: { domElement: document.createElement("canvas") },
        });
      }, [onCreated]);
      return React.createElement(
        "div",
        {
          "data-r3f-canvas": "",
          "data-frameloop": frameloop,
          "data-dpr": String(dpr),
          "data-power": gl?.powerPreference,
          "data-preserve-drawing-buffer": String(gl?.preserveDrawingBuffer),
        },
        children,
      );
    },
    events: () => ({ compute: () => {} }),
    useFrame: (callback: (state: unknown, dt: number) => void) => {
      React.useEffect(() => {
        frameState.callbacks.add(callback);
        return () => {
          frameState.callbacks.delete(callback);
        };
      }, [callback]);
    },
    useThree: (selector: (state: unknown) => unknown) =>
      selector({ invalidate: frameState.invalidate }),
  };
});

vi.mock("@/lib/use-media-query", () => ({
  useMediaQuery: () => mediaState.reduced,
}));

vi.mock("@/lib/webgl-probe", () => ({
  probeWebGL: () => probeState.tier,
}));

import SceneFrame, {
  type SceneFrameLifecycle,
  type SceneFrameStatus,
} from "./SceneFrame";

class IntersectionObserverMock {
  static instances: IntersectionObserverMock[] = [];
  readonly observed = new Set<Element>();
  constructor(private readonly callback: IntersectionObserverCallback) {
    IntersectionObserverMock.instances.push(this);
  }
  observe(element: Element) {
    this.observed.add(element);
  }
  unobserve(element: Element) {
    this.observed.delete(element);
  }
  disconnect() {
    this.observed.clear();
  }
  setIntersecting(isIntersecting: boolean) {
    this.callback(
      [{ isIntersecting } as IntersectionObserverEntry],
      this as unknown as IntersectionObserver,
    );
  }
}

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

function flushFrame(hasRenderable = true) {
  const scene = {
    traverse: (visit: (object: Record<string, unknown>) => void) => {
      if (hasRenderable) visit({ isMesh: true });
    },
  };
  for (const callback of [...frameState.callbacks]) {
    callback({ scene }, 1 / 60);
  }
}

function Boom(): never {
  throw new Error("scene boom");
}

describe("SceneFrame", () => {
  let container: HTMLDivElement;
  let root: Root;
  let statuses: SceneFrameStatus[];
  let ready: boolean[];
  let lifecycle: SceneFrameLifecycle[];
  let consoleError: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    frameState.callbacks.clear();
    canvasState.eventSource = undefined;
    canvasState.events = undefined;
    mediaState.reduced = false;
    probeState.tier = "gpu";
    IntersectionObserverMock.instances = [];
    vi.stubGlobal("IntersectionObserver", IntersectionObserverMock);
    statuses = [];
    ready = [];
    lifecycle = [];
    consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    consoleError.mockRestore();
    vi.unstubAllGlobals();
  });

  function render(node: React.ReactNode) {
    return act(async () => {
      root.render(node);
    });
  }

  function frame(node: React.ReactNode = <mesh />) {
    return (
      <SceneFrame
        onStatusChange={(status) => statuses.push(status)}
        onReadyChange={(value) => ready.push(value)}
        onLifecycleChange={(value) => lifecycle.push(value)}
      >
        {node}
      </SceneFrame>
    );
  }

  function host(): HTMLDivElement {
    return container.firstElementChild as HTMLDivElement;
  }

  it("forwards dpr, buffer, and GPU preference to the renderer", async () => {
    await render(
      <SceneFrame
        dpr={[1, 1]}
        preserveDrawingBuffer={false}
        powerPreference="default"
      >
        <mesh />
      </SceneFrame>,
    );
    const canvas = container.querySelector("[data-r3f-canvas]");
    expect(canvas?.getAttribute("data-dpr")).toBe("1,1");
    expect(canvas?.getAttribute("data-power")).toBe("default");
    expect(canvas?.getAttribute("data-preserve-drawing-buffer")).toBe("false");
  });

  it("routes pointer events through an explicit hit surface", async () => {
    const surface = document.createElement("div");
    await render(
      <SceneFrame eventSource={surface}>
        <mesh />
      </SceneFrame>,
    );
    expect(canvasState.eventSource).toBe(surface);
  });

  it("defaults pointer events to the scene host", async () => {
    await render(frame());
    expect(canvasState.eventSource).toBe(host());
  });

  it("raycasts from client coordinates against the event source rect", async () => {
    const surface = document.createElement("div");
    surface.getBoundingClientRect = () =>
      ({
        left: 100,
        top: 50,
        width: 400,
        height: 200,
      }) as DOMRect;
    await render(
      <SceneFrame eventSource={surface}>
        <mesh />
      </SceneFrame>,
    );
    const manager = canvasState.events?.({});
    expect(manager?.compute).toBeTypeOf("function");
    const setPointer = vi.fn();
    const setFromCamera = vi.fn();
    manager?.compute?.(
      new MouseEvent("pointermove", { clientX: 300, clientY: 150 }),
      {
        pointer: { set: setPointer },
        raycaster: { setFromCamera },
        camera: {},
        events: { connected: surface },
      },
    );
    expect(setPointer).toHaveBeenCalledWith(0, 0);
    expect(setFromCamera).toHaveBeenCalledWith({ set: setPointer }, {});
  });

  it("reports loading, then ready only after the first real frame", async () => {
    await render(frame());

    expect(container.querySelector("[data-r3f-canvas]")).not.toBeNull();
    expect(statuses).toEqual(["loading"]);
    expect(ready).toEqual([]);

    await act(async () => flushFrame());

    expect(statuses).toEqual(["loading", "ready"]);
    expect(ready).toEqual([true]);
    expect(lifecycle.at(-1)).toMatchObject({
      status: "ready",
      paused: false,
      contextLost: false,
      hasContent: true,
    });
  });

  it("does not mount a canvas or fire readiness for an empty scene", async () => {
    await render(frame(null));

    expect(container.querySelector("[data-r3f-canvas]")).toBeNull();
    expect(statuses).toEqual(["idle"]);
    await act(async () => flushFrame());
    expect(ready).toEqual([]);
  });

  it("does not report readiness for a mounted but non-renderable scene", async () => {
    await render(frame(<group />));
    expect(container.querySelector("[data-r3f-canvas]")).not.toBeNull();
    await act(async () => flushFrame(false));
    expect(statuses).toEqual(["loading"]);
    expect(ready).toEqual([]);
  });

  it("creates no canvas for reduced motion or unavailable WebGL", async () => {
    mediaState.reduced = true;
    await render(frame());
    expect(container.querySelector("[data-r3f-canvas]")).toBeNull();
    expect(statuses).toEqual(["fallback"]);
    expect(ready).toEqual([false]);
    expect(lifecycle.at(-1)).toMatchObject({
      reducedMotion: true,
      paused: true,
    });

    await act(async () => root.unmount());
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    statuses = [];
    ready = [];

    mediaState.reduced = false;
    probeState.tier = "none";
    await render(frame());
    expect(container.querySelector("[data-r3f-canvas]")).toBeNull();
    expect(statuses).toEqual(["fallback"]);
    expect(ready).toEqual([false]);
  });

  it("reports context loss and recovers on restore without a host remount", async () => {
    await render(frame());
    await act(async () => flushFrame());
    expect(statuses).toContain("ready");

    await act(async () => {
      host().dispatchEvent(
        new Event("webglcontextlost", { bubbles: true, cancelable: true }),
      );
    });
    expect(statuses).toContain("context-lost");
    expect(ready).toEqual([true, false]);
    expect(lifecycle.at(-1)).toMatchObject({ contextLost: true, paused: true });
    // The canvas stays available so the browser can restore its context.
    expect(container.querySelector("[data-r3f-canvas]")).not.toBeNull();

    await act(async () => {
      host().dispatchEvent(
        new Event("webglcontextrestored", { bubbles: true }),
      );
    });
    await act(async () => flushFrame());

    expect(statuses.at(-1)).toBe("ready");
    expect(ready).toEqual([true, false, true]);
  });

  it("pauses for offscreen and resumes without recreating the canvas", async () => {
    await render(frame());
    await act(async () => flushFrame());
    const canvas = container.querySelector("[data-r3f-canvas]");

    await act(async () => {
      IntersectionObserverMock.instances[0].setIntersecting(false);
    });
    expect(lifecycle.at(-1)).toMatchObject({ status: "ready", paused: true });
    expect(
      container
        .querySelector("[data-r3f-canvas]")
        ?.getAttribute("data-frameloop"),
    ).toBe("never");

    await act(async () => {
      IntersectionObserverMock.instances[0].setIntersecting(true);
    });
    expect(lifecycle.at(-1)).toMatchObject({ status: "ready", paused: false });
    expect(container.querySelector("[data-r3f-canvas]")).toBe(canvas);
  });

  it("reports a render error without rendering a second fallback tree", async () => {
    await render(
      <>
        <div data-host-fallback="">host fallback</div>
        {frame(<Boom />)}
      </>,
    );

    expect(statuses).toContain("error");
    expect(ready).toEqual([false]);
    expect(container.querySelectorAll("[data-host-fallback]")).toHaveLength(1);
    expect(container.textContent).toContain("host fallback");
    await act(async () => flushFrame());
    expect(ready).not.toContain(true);
  });

  it("can retry a failed renderer through resetKey while the host stays mounted", async () => {
    const renderAttempt = (attempt: number) => (
      <SceneFrame
        resetKey={attempt}
        onStatusChange={(status) => statuses.push(status)}
        onReadyChange={(value) => ready.push(value)}
      >
        {attempt === 0 ? <Boom /> : <mesh />}
      </SceneFrame>
    );

    await render(renderAttempt(0));
    expect(container.querySelector("[data-r3f-canvas]")).toBeNull();

    await render(renderAttempt(1));
    expect(container.querySelector("[data-r3f-canvas]")).not.toBeNull();
    await act(async () => flushFrame());
    expect(statuses.at(-1)).toBe("ready");
  });
});
