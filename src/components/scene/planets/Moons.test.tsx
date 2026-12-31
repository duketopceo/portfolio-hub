// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import * as THREE from "three";
import type { OrbitSlot } from "@/components/scene/orbit-layout";
import type { ResolvedPlanetVisual } from "@/lib/planet-visual";
import { FOCUS, HAIRLINE } from "@/components/scene/survey-lines";

vi.mock("@react-three/fiber", () => ({
  // The legacy component's per-frame placement is not under test here; the
  // characterization target is its instanced stack/live moon model.
  useFrame: () => {},
}));

import { Moons } from "./Moons";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const slot: OrbitSlot = {
  x: 1,
  z: 2,
  angle: 0,
  ring: 0,
  labelAbove: true,
};

type FakeInstancedMesh = HTMLElement & {
  __colors?: THREE.Color[];
  instanceColor?: { needsUpdate: boolean };
};

function visual(
  moons: ResolvedPlanetVisual["moons"],
  color = "#336699"
): ResolvedPlanetVisual {
  return {
    surface: "rocky",
    palette: ["#111111", color, "#ffffff"],
    seed: 7,
    tilt: 0,
    rotationSpeed: 0,
    atmosphere: { strength: 0, color: "#ffffff" },
    size: "md",
    shape: "sphere",
    color,
    rings: [],
    moons,
  };
}

describe("Moons characterization (legacy reference only)", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    Object.defineProperty(HTMLElement.prototype, "setColorAt", {
      configurable: true,
      value: function setColorAt(this: FakeInstancedMesh, index: number, color: THREE.Color) {
        (this.__colors ??= [])[index] = color.clone();
        this.instanceColor = { needsUpdate: false };
      },
    });
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    delete (HTMLElement.prototype as { setColorAt?: unknown }).setColorAt;
  });

  it("renders every legacy visual moon through one instanced mesh", async () => {
    const visuals = [
      visual([
        { label: "react", kind: "stack" },
        { label: "example", kind: "live", href: "https://example.com" },
      ]),
      visual([{ label: "go", kind: "stack" }]),
    ];

    await act(async () => {
      root.render(<Moons slots={[slot, slot]} visuals={visuals} />);
    });

    const mesh = container.querySelector("instancedMesh");
    expect(mesh).not.toBeNull();
    expect(mesh?.getAttribute("args")).toBe(",,3");
  });

  it("renders nothing when the legacy visuals carry no moons", async () => {
    await act(async () => {
      root.render(<Moons slots={[slot]} visuals={[visual([])]} />);
    });
    expect(container.querySelector("instancedMesh")).toBeNull();
  });

  it("keeps the legacy semantics: live moons are white, stack moons take the planet tint", async () => {
    const planetColor = "#336699";
    const tinted = new THREE.Color(planetColor).lerp(HAIRLINE, 0.4);

    await act(async () => {
      root.render(
        <Moons
          slots={[slot]}
          visuals={[
            visual([
              { label: "react", kind: "stack" },
              { label: "example", kind: "live", href: "https://example.com" },
            ], planetColor),
          ]}
        />
      );
    });

    const mesh = container.querySelector("instancedMesh") as FakeInstancedMesh;
    expect(mesh.__colors?.[0].getHex()).toBe(tinted.getHex());
    expect(mesh.__colors?.[1].getHex()).toBe(FOCUS.getHex());
  });
});