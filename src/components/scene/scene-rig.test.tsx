// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useRef } from "react";

const threeState = vi.hoisted(() => ({
  viewport: { width: 100, height: 100 },
  size: { width: 1000, height: 800 },
}));

vi.mock("@react-three/fiber", () => ({
  useThree: (selector?: (state: unknown) => unknown) => {
    const state = {
      viewport: threeState.viewport,
      size: threeState.size,
      pointer: { x: 0, y: 0 },
      camera: { position: { x: 0, y: 0, z: 0 } },
    };
    return selector ? selector(state) : state;
  },
  useFrame: () => {},
}));

import {
  FitScale,
  SceneLighting,
  sharedSphereGeometry,
  useFitScaleMarker,
} from "./scene-rig";

class ResizeObserverMock {
  static instances: ResizeObserverMock[] = [];
  readonly observed = new Set<Element>();
  constructor(private readonly callback: ResizeObserverCallback) {
    ResizeObserverMock.instances.push(this);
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
  fire() {
    this.callback([], this as unknown as ResizeObserver);
  }
}

function Marker({ width, height = 0 }: { width: number; height?: number }) {
  const ref = useRef<HTMLDivElement | null>(null);
  useFitScaleMarker(ref);
  return (
    <div
      data-custom-marker=""
      ref={(element) => {
        ref.current = element;
        if (element) {
          Object.defineProperty(element, "offsetWidth", {
            configurable: true,
            value: width,
          });
          Object.defineProperty(element, "offsetHeight", {
            configurable: true,
            value: height,
          });
        }
      }}
    />
  );
}

function OutsideFitScale() {
  const ref = useRef<HTMLSpanElement | null>(null);
  useFitScaleMarker(ref);
  return <span ref={ref}>not registered</span>;
}

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe("sharedSphereGeometry", () => {
  it("reuses one cached unit sphere per quality tier", () => {
    const liteA = sharedSphereGeometry("lite");
    const liteB = sharedSphereGeometry("lite");
    const full = sharedSphereGeometry("full");

    expect(liteA).toBe(liteB);
    expect(full).not.toBe(liteA);
    expect(liteA.parameters.radius).toBe(1);
    expect(liteA.parameters.widthSegments).toBe(56);
    expect(full.parameters.widthSegments).toBe(96);
  });
});

describe("SceneLighting", () => {
  it("renders a key light and ambient fill", () => {
    const container = document.createElement("div");
    const root = createRoot(container);
    act(() => root.render(<SceneLighting intensity={4} ambientIntensity={0.5} />));
    expect(container.querySelector("pointLight")?.getAttribute("intensity")).toBe("4");
    expect(container.querySelector("ambientLight")?.getAttribute("intensity")).toBe("0.5");
    act(() => root.unmount());
  });
});

describe("FitScale", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    ResizeObserverMock.instances = [];
    vi.stubGlobal("ResizeObserver", ResizeObserverMock);
    threeState.viewport = { width: 100, height: 100 };
    threeState.size = { width: 1000, height: 800 };
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    vi.unstubAllGlobals();
  });

  function scale(): number {
    return Number(container.querySelector("group")?.getAttribute("scale"));
  }

  it("fits using registered marker refs, not legacy class selectors", async () => {
    await act(async () => {
      root.render(
        <FitScale rx={40}>
          <Marker width={400} />
        </FitScale>
      );
    });

    // 400px marker => 208px half-margin, 20.8 world units at 10px/unit.
    expect(scale()).toBeCloseTo((50 - 20.8) / 42.5, 5);
    expect(ResizeObserverMock.instances.length).toBeGreaterThan(0);
  });

  it("re-measures when a marker resizes instead of polling each frame", async () => {
    let width = 200;
    function ResizableMarker() {
      const ref = useRef<HTMLDivElement | null>(null);
      useFitScaleMarker(ref);
      return (
        <div
          ref={(element) => {
            ref.current = element;
            if (element) {
              Object.defineProperty(element, "offsetWidth", {
                configurable: true,
                get: () => width,
              });
            }
          }}
        />
      );
    }

    await act(async () => {
      root.render(
        <FitScale rx={40}>
          <ResizableMarker />
        </FitScale>
      );
    });
    const before = scale();

    width = 700;
    await act(async () => {
      for (const observer of ResizeObserverMock.instances) observer.fire();
    });

    expect(scale()).toBeLessThan(before);
  });

  it("optionally fits a vertical extent while preserving the legacy default", async () => {
    await act(async () => {
      root.render(
        <FitScale rx={40}>
          <Marker width={400} />
        </FitScale>
      );
    });
    const legacyScale = scale();
    expect(legacyScale).toBeCloseTo((50 - 20.8) / 42.5, 5);

    await act(async () => {
      root.render(
        <FitScale rx={40} radiusY={100}>
          <Marker width={400} />
        </FitScale>
      );
    });
    // 800px stage over 100 world units => 8 px/unit. The measured vertical
    // margin is the 72px desktop fallback: (50 - 9) / 100 = 0.41.
    expect(scale()).toBeCloseTo(0.41, 5);
    expect(scale()).toBeLessThan(legacyScale);
  });

  it("uses measured marker height when vertical fitting has real markers", async () => {
    await act(async () => {
      root.render(
        <FitScale rx={40} radiusY={100}>
          <Marker width={100} height={45} />
        </FitScale>
      );
    });
    // 800px stage over 100 world units => 8 px/unit. A 45px marker has a
    // 30.5px half-height including the 8px inset. Horizontal fit allows 1.04;
    // vertical fit wins at (50 - 30.5 * 0.125) / 100 = 0.461875.
    expect(scale()).toBeCloseTo(0.461875, 6);
  });

  it("accepts the legacy optional overlay prop and no-ops outside a provider", async () => {
    const overlay = document.createElement("div");
    Object.defineProperty(overlay, "offsetWidth", { value: 100 });
    await act(async () => {
      root.render(
        <FitScale rx={40} overlay={overlay}>
          <OutsideFitScale />
        </FitScale>
      );
    });
    expect(scale()).toBe(1);
  });
});