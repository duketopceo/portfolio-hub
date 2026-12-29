import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import type { ReactNode } from "react";
import { projectConfigs } from "@/data/projects";
import type { EnrichedProject } from "@/lib/types";

/**
 * Characterization only. OrbitalScene is the legacy project-centric
 * composition; U12 must not import or wrap it. These tests document the
 * shape that is being replaced, not a contract to preserve.
 */
const calls = vi.hoisted(() => ({
  planets: [] as { slug: string; sphere: object; visual: { moons: { kind: string }[] } }[],
  moons: [] as { visuals: { moons: { kind: string }[] }[] }[],
}));

vi.mock("@react-three/fiber", () => ({
  useThree: (selector: (state: unknown) => unknown) =>
    selector({
      gl: {
        getContext: () => ({
          getExtension: () => null,
          getParameter: () => "Apple M1 Max",
        }),
      },
    }),
}));

vi.mock("@react-three/drei", () => ({
  Html: ({ children }: { children: ReactNode }) => (
    <div data-html-anchor="">{children}</div>
  ),
}));

vi.mock("@/components/scene/scene-rig", () => ({
  CameraDrift: () => null,
  FitScale: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  Star: ({ children }: { children: ReactNode }) => <div>{children}</div>,
}));

vi.mock("@/components/scene/survey-lines", async () => {
  const THREE = await import("three");
  return {
    HAIRLINE: new THREE.Color("#F2EFEA"),
    BodyLines: () => null,
    StaticLines: () => null,
    ellipsePoints: () => [],
  };
});

vi.mock("@/components/scene/survey-markers", () => ({
  FocusBeacon: () => null,
  SightingLine: () => null,
  SurveySphere: () => null,
}));

vi.mock("@/components/scene/planets", () => ({
  Planet: (props: {
    visual: { slug?: string; moons: { kind: string }[] };
    sphere: object;
  }) => {
    calls.planets.push({
      slug: String(props.visual.slug ?? calls.planets.length),
      sphere: props.sphere,
      visual: props.visual,
    });
    return <div data-legacy-planet="" />;
  },
  Moons: (props: { visuals: { moons: { kind: string }[] }[] }) => {
    calls.moons.push(props);
    return <div data-legacy-moons="" />;
  },
}));

import OrbitalScene from "./OrbitalScene";

function legacyProjects(): EnrichedProject[] {
  return projectConfigs
    .filter((project) => project.techStack.length > 0)
    .slice(0, 3)
    .map((project) => ({
      ...project,
      repo: null,
      lastUpdated: "",
      language: null,
      languages: [],
      stars: 0,
      forks: 0,
      openIssuesCount: 0,
      ciStatus: null,
      githubUrl: null,
    }));
}

describe("OrbitalScene characterization (legacy reference only)", () => {
  it("composes one project per planet and one marker per project", () => {
    calls.planets.length = 0;
    calls.moons.length = 0;
    const projects = legacyProjects();

    const html = renderToStaticMarkup(
      <OrbitalScene
        projects={projects}
        focusIndex={0}
        rx={20}
        rz={10}
        renderMarker={(project) => (
          <a href={`/projects/${project.slug}`}>{project.displayName}</a>
        )}
      />
    );

    expect(calls.planets).toHaveLength(projects.length);
    for (const project of projects) {
      expect(html).toContain(`href="/projects/${project.slug}"`);
    }
    // One shared unit sphere is passed to every project planet.
    expect(new Set(calls.planets.map((call) => call.sphere)).size).toBe(1);
  });

  it("feeds Moons the legacy stack/live visual model, not repository records", () => {
    calls.planets.length = 0;
    calls.moons.length = 0;
    const projects = legacyProjects();

    renderToStaticMarkup(
      <OrbitalScene
        projects={projects}
        focusIndex={0}
        rx={20}
        rz={10}
        renderMarker={() => null}
      />
    );

    expect(calls.moons).toHaveLength(1);
    expect(calls.moons[0].visuals).toHaveLength(projects.length);
    for (const visual of calls.moons[0].visuals) {
      for (const moon of visual.moons) {
        expect(["stack", "live"]).toContain(moon.kind);
      }
    }
  });
});