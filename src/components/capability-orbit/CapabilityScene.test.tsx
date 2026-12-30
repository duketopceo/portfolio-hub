// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import type { ReactNode } from "react";
import { renderToString } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  CAPABILITY_IDS,
  capabilityMeta,
  type CapabilityId,
} from "@/data/capability-meta";
import { CAPABILITY_PLANETS } from "@/lib/capability-planet";
import type {
  CapabilityOrbitGroup,
  CapabilityOrbitRepository,
  SceneBodyVisual,
} from "@/lib/capability-orbit";
import CapabilityScene, {
  capabilityFitRadii,
  markerCollisionLanes,
  ringBulge,
  repositoryMoonSlugs,
  type CapabilitySceneProps,
  type MarkerLaneBox,
} from "./CapabilityScene";
import type { CapabilityMarkerHandlers } from "./CapabilityMarkers";

const sceneMocks = vi.hoisted(() => ({
  overlay: { id: "scene-overlay" },
  portals: [] as Array<{ current: unknown } | undefined>,
  frameRegistrations: 0,
}));

vi.mock("@react-three/fiber", () => ({
  useFrame: () => {
    sceneMocks.frameRegistrations += 1;
  },
  useThree: (selector: (state: { size: { width: number } }) => unknown) =>
    selector({ size: { width: 1440 } }),
}));

vi.mock("@react-three/drei", () => ({
  Html: ({
    children,
    portal,
  }: {
    children: ReactNode;
    portal?: { current: unknown };
  }) => {
    sceneMocks.portals.push(portal);
    return <div data-html-anchor="">{children}</div>;
  },
}));

vi.mock("@/components/scene/SceneFrame", () => ({
  default: ({
    children,
    dpr,
    preserveDrawingBuffer,
    powerPreference,
  }: {
    children: ReactNode;
    dpr?: [number, number];
    preserveDrawingBuffer?: boolean;
    powerPreference?: string;
  }) => (
    <div
      data-scene-frame=""
      data-dpr={String(dpr)}
      data-preserve-drawing-buffer={String(preserveDrawingBuffer)}
      data-power-preference={powerPreference}
    >
      {children}
    </div>
  ),
  useSceneOverlay: () => sceneMocks.overlay,
}));

vi.mock("@/components/scene/scene-rig", () => ({
  FitScale: ({ children }: { children: ReactNode }) => (
    <div data-fit-scale="">{children}</div>
  ),
  Star: ({ children }: { children: ReactNode }) => (
    <div data-star="">{children}</div>
  ),
  useSharedSphereGeometry: () => ({}),
  useFitScaleMarker: () => {},
}));

vi.mock("@/components/scene/planets/Planet", () => ({
  Planet: ({
    radius,
    visual,
  }: {
    radius: number;
    visual: SceneBodyVisual & { moons: unknown[] };
  }) => (
    <div
      data-planet=""
      data-surface={visual.surface}
      data-radius={radius}
      data-rotation-speed={visual.rotationSpeed}
      data-legacy-moons={visual.moons.length}
    />
  ),
}));

const handlers: CapabilityMarkerHandlers = {
  onGroupPointerEnter: () => {},
  onGroupFocus: () => {},
  onGroupActivate: () => {},
  onGroupKeyDown: () => {},
  onMoonPointerEnter: () => {},
  onMoonPointerLeave: () => {},
  onMoonFocus: () => {},
  onMoonActivate: () => {},
};

function visual(seed: number): SceneBodyVisual {
  return {
    surface: "rocky",
    palette: ["#111111", "#222222", "#333333"],
    seed,
    tilt: 0,
    rotationSpeed: 0.1,
    atmosphere: { strength: 0.2, color: "#FFFFFF" },
    size: "md",
    shape: "sphere",
    color: "#ABCDEF",
    rings: [],
  };
}

function makeMoon(
  groupId: CapabilityId,
  index: number,
): CapabilityOrbitRepository {
  const slug = `${groupId}-repo-${index}`;
  return {
    slug,
    displayName: slug,
    outcome: "Ships a verified result",
    tagline: "Tagline",
    groupId,
    groupLabel: capabilityMeta[groupId].label,
    groupCount: 2,
    href: `/projects/${slug}`,
    private: false,
    pinned: false,
    actions: [
      { kind: "dossier", label: "Open case study", href: `/projects/${slug}` },
    ],
    visual: visual(index + 1),
  };
}

function makeGroups(): CapabilityOrbitGroup[] {
  return CAPABILITY_IDS.map((id) => ({
    id,
    label: capabilityMeta[id].label,
    short: capabilityMeta[id].short,
    description: capabilityMeta[id].description,
    count: 2,
    visual: CAPABILITY_PLANETS[id],
    moons: [makeMoon(id, 1), makeMoon(id, 2)],
    publicMoonCount: 2,
    registry: {
      label: "View all in this capability",
      href: `/projects?group=${id}`,
    },
  }));
}

function renderScene(overrides: Partial<CapabilitySceneProps> = {}) {
  const groups = makeGroups();
  const props: CapabilitySceneProps = {
    groups,
    activeGroupId: groups[0].id,
    previewSlug: null,
    previewPinned: false,
    rovingGroupId: groups[0].id,
    interactive: true,
    motionPaused: false,
    quality: "full",
    onStatusChange: () => {},
    ...handlers,
    ...overrides,
  };
  const host = document.createElement("div");
  host.innerHTML = renderToString(<CapabilityScene {...props} />);
  return { host, groups };
}

describe("CapabilityScene", () => {
  beforeEach(() => {
    sceneMocks.portals = [];
    sceneMocks.frameRegistrations = 0;
  });

  it("renders seven capability planets and only the active group's repository moons", () => {
    const groups = makeGroups();
    const active = groups[3];
    const { host } = renderScene({
      groups,
      activeGroupId: active.id,
      rovingGroupId: active.id,
      previewSlug: active.moons[0].slug,
      previewPinned: true,
    });

    expect(host.querySelectorAll("[data-planet]")).toHaveLength(7);
    const surfaces = [...host.querySelectorAll("[data-planet]")].map((node) =>
      node.getAttribute("data-surface"),
    );
    expect(new Set(surfaces).size).toBe(7);
    expect(host.querySelectorAll("[data-orbit-group]")).toHaveLength(7);
    expect(host.querySelectorAll("[data-orbit-moon]")).toHaveLength(2);
    expect(
      [...host.querySelectorAll("[data-orbit-moon]")].map((node) =>
        node.getAttribute("data-orbit-moon"),
      ),
    ).toEqual(active.moons.map((moon) => moon.slug));
    expect(
      host.querySelector("[data-orbit-moon]")?.getAttribute("aria-expanded"),
    ).toBe("true");
    expect(
      host.querySelectorAll('[data-orbit-group][aria-expanded="true"]'),
    ).toHaveLength(1);
    expect(host.querySelector('[data-orbit-group][aria-expanded="true"]')).toBe(
      host.querySelector(`[data-orbit-group="${active.id}"]`),
    );
  });

  it("anchors labels and body centers in the sibling overlay portal", () => {
    const groups = makeGroups();
    renderScene({
      groups,
      activeGroupId: groups[1].id,
      rovingGroupId: groups[1].id,
    });

    expect(sceneMocks.portals).toHaveLength(18);
    for (const portal of sceneMocks.portals) {
      expect(portal?.current).toBe(sceneMocks.overlay);
    }
  });

  it("anchors planet and moon bodies with no hotspot boxes and dims inactive labels", () => {
    const groups = makeGroups();
    const active = groups[2];
    const { host } = renderScene({
      groups,
      activeGroupId: active.id,
      rovingGroupId: active.id,
    });

    expect(host.querySelector("[data-planet-hotspot]")).toBeNull();
    const hitArea = host.querySelector("[data-orbit-hit-area]");
    expect(hitArea?.getAttribute("aria-hidden")).toBe("true");
    expect(
      host.querySelector("[data-scene-frame]")?.previousElementSibling,
    ).toBe(hitArea);

    const planetAnchors = [...host.querySelectorAll("[data-planet-anchor]")];
    expect(planetAnchors).toHaveLength(7);
    expect(
      planetAnchors.map((node) => node.getAttribute("data-planet-anchor")),
    ).toEqual(groups.map((group) => group.id));
    expect(
      planetAnchors.every(
        (node) => node.getAttribute("aria-hidden") === "true",
      ),
    ).toBe(true);

    const moonAnchors = [...host.querySelectorAll("[data-moon-anchor]")];
    expect(
      moonAnchors.map((node) => node.getAttribute("data-moon-anchor")),
    ).toEqual(active.moons.map((moon) => moon.slug));
    expect(
      moonAnchors.every((node) => node.getAttribute("aria-hidden") === "true"),
    ).toBe(true);

    const groupMarkers = [
      ...host.querySelectorAll('[data-marker-anchor^="group:"]'),
    ];
    expect(groupMarkers).toHaveLength(7);
    const dimmed = groupMarkers.filter(
      (node) => node.getAttribute("data-marker-dimmed") === "true",
    );
    expect(dimmed).toHaveLength(6);
    const visible = groupMarkers.find(
      (node) => node.getAttribute("data-marker-dimmed") !== "true",
    );
    expect(
      visible
        ?.querySelector("[data-orbit-group]")
        ?.getAttribute("data-orbit-group"),
    ).toBe(active.id);
    expect(host.querySelectorAll("[data-orbit-moon]")).toHaveLength(2);
    expect(
      host
        .querySelector('[data-marker-anchor^="repository:"]')
        ?.getAttribute("data-marker-dimmed"),
    ).toBeNull();
  });

  it("uses one shared frame rig and pauses only autonomous spin", () => {
    const { host } = renderScene({ motionPaused: true });
    expect(sceneMocks.frameRegistrations).toBe(1);
    const speeds = [...host.querySelectorAll("[data-rotation-speed]")].map(
      (node) => Number(node.getAttribute("data-rotation-speed")),
    );
    expect(speeds).toHaveLength(7);
    expect(speeds.every((speed) => speed === 0)).toBe(true);
  });

  it("composes U4 primitives and DTO moons without the legacy scene", () => {
    const source = readFileSync(
      "src/components/capability-orbit/CapabilityScene.tsx",
      "utf8",
    )
      .replace(/\/\*[\s\S]*?\*\//g, "")
      .replace(/\/\/.*$/gm, "");
    expect(source).not.toMatch(/OrbitalScene|EnrichedProject|\bMoons\b/);
    expect(source.match(/useFrame\(/g)).toHaveLength(1);
    expect(source).toMatch(/orbitLayout|moonOffset|ringScale/);
    expect(source).toMatch(/from "@\/components\/scene\/SceneFrame"/);
    expect(source).toMatch(/from "@\/components\/scene\/scene-rig"/);
    expect(source).toMatch(/from "@\/components\/scene\/planets\/Planet"/);
  });

  it("keeps the damped ring bulge and repository moon order pure", () => {
    const groups = makeGroups();
    expect(ringBulge(0, 0.4, 0.1)).toBe(1);
    expect(ringBulge(1, 0.1, 0.1)).toBeGreaterThan(1);
    expect(ringBulge(1, Math.PI + 0.1, 0.1)).toBeLessThan(1);
    expect(repositoryMoonSlugs(groups[2])).toEqual(
      groups[2].moons.map((moon) => moon.slug),
    );
    expect(repositoryMoonSlugs(undefined)).toEqual([]);
  });

  it("fits the resting ring and group labels without reserving hidden moon orbits", () => {
    const groups = makeGroups();
    const first = capabilityFitRadii(groups, 12, 6, 1440);
    const second = capabilityFitRadii(groups, 12, 6, 1440);
    const withoutMoons = capabilityFitRadii(
      groups.map((group) => ({ ...group, moons: [] })),
      12,
      6,
      1440,
    );

    expect(first).toEqual(second);
    expect(first).toEqual(withoutMoons);
    expect(first.rx).toBeGreaterThan(12 * 1.07 + 1);
    expect(first.ry).toBeGreaterThan(6 * 1.07);
    expect(first.rx).toBeGreaterThan(first.ry);
  });

  it("resolves measured 320px clusters and active moons into clear lanes", () => {
    const boxes: MarkerLaneBox[] = [
      {
        key: "group:evals-routing",
        top: 392,
        left: 130,
        width: 65,
        height: 44,
      },
      {
        key: "group:retrieval-memory",
        top: 400,
        left: 184,
        width: 82,
        height: 44,
      },
      {
        key: "group:agents-computer-use",
        top: 480,
        left: 170,
        width: 75,
        height: 44,
      },
      {
        key: "group:desktop-devtools",
        top: 488,
        left: 129,
        width: 89,
        height: 44,
      },
      { key: "group:platforms-web", top: 489, left: 96, width: 90, height: 44 },
      { key: "group:mobile-apps", top: 480, left: 46, width: 74, height: 44 },
      { key: "group:hardware-sim", top: 410, left: 91, width: 90, height: 44 },
      { key: "repository:argus", top: 398, left: 141, width: 128, height: 44 },
      {
        key: "repository:orchestral",
        top: 474,
        left: 155,
        width: 157,
        height: 44,
      },
    ];
    const offsets = markerCollisionLanes(boxes, 704);
    const rects = boxes.map((box) => ({
      key: box.key,
      left: box.left,
      right: box.left + box.width,
      top: box.top + (offsets.get(box.key) ?? 0),
      bottom: box.top + (offsets.get(box.key) ?? 0) + box.height,
    }));

    for (const rect of rects) {
      expect(rect.top, rect.key).toBeGreaterThanOrEqual(8);
      expect(rect.bottom, rect.key).toBeLessThanOrEqual(704 - 8);
    }
    for (let index = 0; index < rects.length; index += 1) {
      for (let other = index + 1; other < rects.length; other += 1) {
        const a = rects[index];
        const b = rects[other];
        const intersects =
          a.left < b.right &&
          a.right > b.left &&
          a.top < b.bottom &&
          a.bottom > b.top;
        expect(intersects, `${a.key} overlaps ${b.key}`).toBe(false);
      }
    }
  });

  it("locks the pointed group label while placing new moon labels around it", () => {
    const boxes: MarkerLaneBox[] = [
      {
        key: "group:evals-routing",
        top: 200,
        left: 120,
        width: 126,
        height: 44,
      },
      {
        key: "group:retrieval-memory",
        top: 200,
        left: 120,
        width: 150,
        height: 44,
      },
      { key: "repository:argus", top: 200, left: 120, width: 133, height: 44 },
      {
        key: "repository:orchestral",
        top: 196,
        left: 120,
        width: 163,
        height: 44,
      },
    ];
    const offsets = markerCollisionLanes(boxes, 640, 4, {
      locked: { "group:evals-routing": -36 },
    });

    expect(offsets.get("group:evals-routing")).toBe(-36);
    const rects = boxes.map((box) => ({
      key: box.key,
      left: box.left,
      right: box.left + box.width,
      top: box.top + (offsets.get(box.key) ?? 0),
      bottom: box.top + (offsets.get(box.key) ?? 0) + box.height,
    }));
    for (const rect of rects) {
      expect(rect.top, rect.key).toBeGreaterThanOrEqual(8);
      expect(rect.bottom, rect.key).toBeLessThanOrEqual(640 - 8);
    }
    for (let index = 0; index < rects.length; index += 1) {
      for (let other = index + 1; other < rects.length; other += 1) {
        const a = rects[index];
        const b = rects[other];
        const intersects =
          a.left < b.right &&
          a.right > b.left &&
          a.top < b.bottom &&
          a.bottom > b.top;
        expect(intersects, `${a.key} overlaps ${b.key}`).toBe(false);
      }
    }
  });

  it("keeps a locked marker stable when the dense fallback packs neighbors", () => {
    const boxes: MarkerLaneBox[] = Array.from({ length: 13 }, (_, index) => ({
      key: index === 6 ? "group:evals-routing" : `repository:${index}`,
      top: 330 + (index % 3),
      left: 40,
      width: 150,
      height: 44,
    }));
    const offsets = markerCollisionLanes(boxes, 704, 4, {
      locked: { "group:evals-routing": -20 },
    });

    expect(offsets.get("group:evals-routing")).toBe(-20);
    for (const box of boxes) {
      if (box.key === "group:evals-routing") continue;
      const top = box.top + (offsets.get(box.key) ?? 0);
      expect(top, box.key).toBeGreaterThanOrEqual(8);
      expect(top + box.height, box.key).toBeLessThanOrEqual(704 - 8);
    }
  });

  it("keeps a marker inside the stage when one lane direction is blocked", () => {
    const boxes: MarkerLaneBox[] = [
      { key: "repository:top", top: -53, left: 10, width: 144, height: 44 },
    ];
    const offsets = markerCollisionLanes(boxes, 200);
    const top = boxes[0].top + (offsets.get("repository:top") ?? 0);
    expect(top).toBeGreaterThanOrEqual(8);
    expect(top + boxes[0].height).toBeLessThanOrEqual(200 - 8);
  });

  it("falls back to a dense in-stage stack for a saturated compact ring", () => {
    const boxes: MarkerLaneBox[] = Array.from({ length: 13 }, (_, index) => ({
      key: index < 7 ? `group:${index}` : `repository:${index}`,
      top: 300 + (index % 3),
      left: 40 + (index % 4) * 8,
      width: 150,
      height: 44,
    }));
    const offsets = markerCollisionLanes(boxes, 704);
    const rects = boxes.map((box) => ({
      key: box.key,
      top: box.top + (offsets.get(box.key) ?? 0),
      bottom: box.top + (offsets.get(box.key) ?? 0) + box.height,
    }));
    for (const rect of rects) {
      expect(rect.top, rect.key).toBeGreaterThanOrEqual(8);
      expect(rect.bottom, rect.key).toBeLessThanOrEqual(704 - 8);
    }
    const sorted = [...rects].sort((a, b) => a.top - b.top);
    for (let index = 1; index < sorted.length; index += 1) {
      expect(sorted[index].top).toBeGreaterThanOrEqual(
        sorted[index - 1].bottom,
      );
    }
  });

  it("keeps the seven idle landscape labels inside a short stage", () => {
    const boxes: MarkerLaneBox[] = [
      {
        key: "group:evals-routing",
        top: 45.7,
        left: 388.5,
        width: 72.7,
        height: 45,
      },
      {
        key: "group:retrieval-memory",
        top: 58.9,
        left: 499.9,
        width: 92.7,
        height: 45,
      },
      {
        key: "group:agents-computer-use",
        top: 158.6,
        left: 536.3,
        width: 85,
        height: 45,
      },
      {
        key: "group:desktop-devtools",
        top: 194.5,
        left: 443.2,
        width: 100.5,
        height: 45,
      },
      {
        key: "group:platforms-web",
        top: 196.5,
        left: 289.4,
        width: 103.1,
        height: 45,
      },
      {
        key: "group:mobile-apps",
        top: 156.3,
        left: 225.8,
        width: 82.6,
        height: 45,
      },
      {
        key: "group:hardware-sim",
        top: 58.7,
        left: 253.8,
        width: 103,
        height: 45,
      },
    ];
    const offsets = markerCollisionLanes(boxes, 281, 4);
    const rects = boxes.map((box) => ({
      key: box.key,
      left: box.left,
      right: box.left + box.width,
      top: box.top + (offsets.get(box.key) ?? 0),
      bottom: box.top + (offsets.get(box.key) ?? 0) + box.height,
    }));

    for (const rect of rects) {
      expect(rect.top, rect.key).toBeGreaterThanOrEqual(8);
      expect(rect.bottom, rect.key).toBeLessThanOrEqual(281 - 8);
    }
    for (let index = 0; index < rects.length; index += 1) {
      for (let other = index + 1; other < rects.length; other += 1) {
        const a = rects[index];
        const b = rects[other];
        const intersects =
          a.left < b.right &&
          a.right > b.left &&
          a.top < b.bottom &&
          a.bottom > b.top;
        expect(intersects, `${a.key} overlaps ${b.key}`).toBe(false);
      }
    }
  });

  it("keeps the measured 390px Escape cluster inside the stage", () => {
    const boxes: MarkerLaneBox[] = [
      {
        key: "group:evals-routing",
        top: 303.5,
        left: 129.4,
        width: 65.3,
        height: 44,
      },
      {
        key: "group:retrieval-memory",
        top: 333.0,
        left: 186.2,
        width: 82,
        height: 44,
      },
      {
        key: "group:agents-computer-use",
        top: 420.5,
        left: 147.4,
        width: 75.4,
        height: 44,
      },
      {
        key: "group:desktop-devtools",
        top: 423.3,
        left: 102.3,
        width: 89,
        height: 44,
      },
      {
        key: "group:platforms-web",
        top: 424.0,
        left: 81.7,
        width: 90.2,
        height: 44,
      },
      {
        key: "group:mobile-apps",
        top: 412.4,
        left: 29.5,
        width: 73.8,
        height: 44,
      },
      {
        key: "group:hardware-sim",
        top: 334.9,
        left: 75,
        width: 90.2,
        height: 44,
      },
      {
        key: "repository:orchestral",
        top: 306.8,
        left: 65.6,
        width: 157.4,
        height: 44,
      },
      {
        key: "repository:argus",
        top: 297.0,
        left: 84,
        width: 127.8,
        height: 44,
      },
      {
        key: "repository:openrouter",
        top: 304.1,
        left: 117.2,
        width: 147.9,
        height: 44,
      },
      {
        key: "repository:openrouter-usage",
        top: 306.7,
        left: 67.7,
        width: 143.8,
        height: 44,
      },
    ];
    const offsets = markerCollisionLanes(boxes, 704);
    for (const box of boxes) {
      const top = box.top + (offsets.get(box.key) ?? 0);
      expect(top, box.key).toBeGreaterThanOrEqual(8);
      expect(top + box.height, box.key).toBeLessThanOrEqual(704 - 8);
    }
  });
});
describe("CapabilityScene renderer policy", () => {
  beforeEach(() => {
    sceneMocks.portals = [];
    sceneMocks.frameRegistrations = 0;
  });

  it("gives the lite tier a 1x buffer, no readback copy, and low-power GPU", () => {
    const { host } = renderScene({ quality: "lite" });
    const frame = host.querySelector("[data-scene-frame]");
    expect(frame?.getAttribute("data-dpr")).toBe("1,1");
    expect(frame?.getAttribute("data-preserve-drawing-buffer")).toBe("false");
    expect(frame?.getAttribute("data-power-preference")).toBe("low-power");
  });

  it("gives the full tier a capped supersample and default GPU choice", () => {
    const { host } = renderScene({ quality: "full" });
    const frame = host.querySelector("[data-scene-frame]");
    expect(frame?.getAttribute("data-dpr")).toBe("1,1.25");
    expect(frame?.getAttribute("data-preserve-drawing-buffer")).toBe("false");
    expect(frame?.getAttribute("data-power-preference")).toBe("default");
  });
});
