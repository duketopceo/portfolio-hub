import { describe, expect, it, vi } from "vitest";

// The builder is marked with the `server-only` package. Vitest has no Next
// bundler alias, so provide the marker module for the node test environment.
vi.mock("server-only", () => ({}));

import { CAPABILITY_IDS, capabilityMeta } from "@/data/capability-meta";
import { RANKING_PINS } from "@/data/ranking-pins";
import { CAPABILITY_PLANETS } from "@/lib/capability-planet";
import { listedProjects } from "@/lib/catalog";
import { isProjectLive, projectLiveHref } from "@/lib/deployments";
import { publicGithubUrl } from "@/lib/github-public-url";
import { rankProjects } from "@/lib/ranking";
import type { ProjectConfig } from "@/lib/types";
import {
  buildCapabilityOrbit,
  capabilityOrbitActionSchema,
  capabilityOrbitGroupSchema,
  capabilityOrbitRepositorySchema,
  capabilityOrbitSchema,
  sceneBodyVisualSchema,
} from "./capability-orbit";

const listed = listedProjects();
const ranked = rankProjects(listed);
const dto = buildCapabilityOrbit(ranked);
const sourceBySlug = new Map(listed.map((project) => [project.slug, project]));
const allMoons = dto.groups.flatMap((group) => group.moons);
const moonBySlug = new Map(allMoons.map((moon) => [moon.slug, moon]));

const PRIVATE_FIXTURES = [
  "khan",
  "luke-agents",
  "pace-server",
  "personal-blog",
  "kate",
  "cairn",
  "rts-skyrim",
  "scooter-ios",
  "homelab",
  "operations-app",
  "workspace-fork",
] as const;

/**
 * Every key path in a JSON value. Arrays add a `[]` segment; object keys are
 * visited recursively. This is the exact recursive shape assertion used for
 * private fixtures, so an added key cannot hide at any depth.
 */
function keyPaths(value: unknown, prefix = ""): string[] {
  if (Array.isArray(value)) {
    const path = `${prefix}[]`;
    return [path, ...value.flatMap((item) => keyPaths(item, path))];
  }
  if (value !== null && typeof value === "object") {
    return Object.keys(value)
      .sort()
      .flatMap((key) => {
        const path = prefix ? `${prefix}.${key}` : key;
        return [path, ...keyPaths((value as Record<string, unknown>)[key], path)];
      });
  }
  return [];
}

const PRIVATE_MOON_PATHS = [
  "actions",
  "actions[]",
  "actions[].href",
  "actions[].kind",
  "actions[].label",
  "displayName",
  "groupId",
  "groupCount",
  "groupLabel",
  "href",
  "outcome",
  "pinned",
  "private",
  "slug",
  "tagline",
  "visual",
  "visual.atmosphere",
  "visual.atmosphere.color",
  "visual.atmosphere.strength",
  "visual.color",
  "visual.palette",
  "visual.palette[]",
  "visual.rings",
  "visual.rings[]",
  "visual.rotationSpeed",
  "visual.seed",
  "visual.shape",
  "visual.size",
  "visual.surface",
  "visual.tilt",
];

const RING_PATHS = [
  "visual.rings[].bands",
  "visual.rings[].color",
  "visual.rings[].inner",
  "visual.rings[].opacity",
  "visual.rings[].outer",
  "visual.rings[].tilt",
];

describe("capability orbit DTO", () => {
  it("has seven groups in CAPABILITY_IDS order with curated metadata", () => {
    expect(dto.groups.map((group) => group.id)).toEqual([...CAPABILITY_IDS]);
    for (const group of dto.groups) {
      const meta = capabilityMeta[group.id];
      expect(group.label).toBe(meta.label);
      expect(group.short).toBe(meta.short);
      expect(group.description).toBe(meta.description);
    }
  });

  it("gives every group its own bespoke planet visual, never a moon's", () => {
    for (const group of dto.groups) {
      expect(group.visual).toEqual(CAPABILITY_PLANETS[group.id]);
    }
    expect(new Set(dto.groups.map((group) => group.visual.surface)).size).toBe(7);
  });

  it("contains exactly 37 listed projects once, with baseline group counts", () => {
    expect(listed).toHaveLength(37);
    expect(allMoons).toHaveLength(37);
    expect(new Set(allMoons.map((moon) => moon.slug)).size).toBe(37);
    expect(new Set(allMoons.map((moon) => moon.slug))).toEqual(
      new Set(listed.map((project) => project.slug))
    );
    expect(dto.groups.map((group) => group.count)).toEqual([4, 6, 6, 6, 6, 3, 6]);
    expect(dto.groups.reduce((sum, group) => sum + group.count, 0)).toBe(37);
  });

  it("preserves rank order within each group and excludes components and earlier work", () => {
    for (const group of dto.groups) {
      const expected = ranked
        .filter((project) => project.capability === group.id)
        .map((project) => project.slug);
      expect(group.moons.map((moon) => moon.slug)).toEqual(expected);
    }
    for (const project of listed) {
      expect(project.parentSlug).toBeUndefined();
      expect(project.era).toBeUndefined();
    }
  });

  it("derives all four pinned flags from RANKING_PINS", () => {
    expect(allMoons.filter((moon) => moon.pinned).map((moon) => moon.slug).sort()).toEqual(
      [...RANKING_PINS].sort()
    );
    for (const moon of allMoons) {
      expect(moon.pinned).toBe((RANKING_PINS as readonly string[]).includes(moon.slug));
    }
  });

  it("derives public moon counts and private distribution from the catalog", () => {
    expect(dto.groups.map((group) => group.publicMoonCount)).toEqual([4, 5, 5, 5, 3, 0, 4]);
    expect(
      dto.groups.map((group) => group.moons.filter((moon) => moon.private).length)
    ).toEqual([0, 1, 1, 1, 3, 3, 2]);
    expect(allMoons.filter((moon) => moon.private)).toHaveLength(11);
    expect(allMoons.filter((moon) => !moon.private)).toHaveLength(26);
  });

  it("uses public-scope-correct registry labels and group-filtered hrefs", () => {
    const groupsWithPrivate = new Set([
      "retrieval-memory",
      "agents-computer-use",
      "desktop-devtools",
      "platforms-web",
      "mobile-apps",
      "hardware-sim",
    ]);
    for (const group of dto.groups) {
      expect(group.registry.href).toBe(`/projects?group=${group.id}`);
      expect(group.registry.label).toBe(
        groupsWithPrivate.has(group.id)
          ? "View public work in this capability"
          : "View all in this capability"
      );
    }
  });

  it("gives every moon a local dossier action and only existing public actions", () => {
    for (const moon of allMoons) {
      const project = sourceBySlug.get(moon.slug);
      expect(project, moon.slug).toBeDefined();
      if (!project) continue;

      expect(moon.href).toBe(`/projects/${moon.slug}`);
      expect(moon.actions[0]).toEqual({
        kind: "dossier",
        label: "Open case study",
        href: `/projects/${moon.slug}`,
      });

      if (project.private) {
        expect(moon.actions).toEqual([
          {
            kind: "dossier",
            label: "Open case study",
            href: `/projects/${moon.slug}`,
          },
        ]);
        continue;
      }

      const expectedSource = project.siteOnly
        ? null
        : publicGithubUrl(false, project.repoName, project.repoOwner);
      const expectedLive = isProjectLive(project) ? projectLiveHref(project) : undefined;
      expect(moon.actions.map((action) => action.kind)).toEqual([
        "dossier",
        ...(expectedSource ? ["source"] : []),
        ...(expectedLive ? ["live"] : []),
      ]);
      expect(moon.actions.find((action) => action.kind === "source")?.href).toBe(
        expectedSource ?? undefined
      );
      expect(moon.actions.find((action) => action.kind === "live")?.href).toBe(
        expectedLive ?? undefined
      );
    }
  });

  it("omits source actions for site-only entries", () => {
    const siteOnly = moonBySlug.get("agent-zero-plugins");
    expect(siteOnly).toBeDefined();
    expect(siteOnly?.actions.map((action) => action.kind)).toEqual(["dossier"]);
  });

  it("keeps private action arrays to the dossier even when curated visual moons have hrefs", () => {
    for (const slug of ["khan", "pace-server", "personal-blog", "kate"]) {
      const moon = moonBySlug.get(slug);
      expect(moon, slug).toBeDefined();
      expect(moon?.actions).toEqual([
        {
          kind: "dossier",
          label: "Open case study",
          href: `/projects/${slug}`,
        },
      ]);
    }
    expect(JSON.stringify(moonBySlug.get("khan"))).not.toContain("khanai.app");
    expect(JSON.stringify(moonBySlug.get("pace-server"))).not.toContain("pacehq.io");
    expect(JSON.stringify(moonBySlug.get("personal-blog"))).not.toContain(
      "blog.luke-the-duke.com"
    );
    expect(JSON.stringify(moonBySlug.get("kate"))).not.toContain("kate.shippedit.dev");
  });

  it("rejects empty and unknown capabilities instead of adding an eighth planet", () => {
    const base = sourceBySlug.get("orchestral");
    expect(base).toBeDefined();
    if (!base) return;

    const withCapability = (slug: string, capability: unknown): ProjectConfig =>
      ({ ...base, slug, capability }) as ProjectConfig;

    expect(() =>
      buildCapabilityOrbit([...ranked, withCapability("empty", "")])
    ).toThrow(/empty capability/i);
    expect(() =>
      buildCapabilityOrbit([...ranked, withCapability("missing", undefined)])
    ).toThrow(/empty capability/i);
    expect(() =>
      buildCapabilityOrbit([...ranked, withCapability("rogue", "finance")])
    ).toThrow(/unknown capability/i);
  });

  it("round-trips the DTO through JSON without dropping or adding keys", () => {
    const roundTripped = JSON.parse(JSON.stringify(dto)) as unknown;
    expect(capabilityOrbitSchema.parse(roundTripped)).toEqual(dto);
    expect(keyPaths(roundTripped)).toEqual(keyPaths(dto));
  });
});

describe("closed DTO schemas", () => {
  const group = dto.groups[0];
  const moon = group.moons[0];
  const ringed = allMoons.find((candidate) => candidate.visual.rings.length > 0);

  it("rejects unknown keys at the DTO, group, registry, moon, and action levels", () => {
    expect(() => capabilityOrbitSchema.parse({ ...dto, extra: true })).toThrow();
    expect(() => capabilityOrbitGroupSchema.parse({ ...group, extra: true })).toThrow();
    expect(() =>
      capabilityOrbitGroupSchema.parse({
        ...group,
        registry: { ...group.registry, extra: true },
      })
    ).toThrow();
    expect(() =>
      capabilityOrbitRepositorySchema.parse({ ...moon, extra: true })
    ).toThrow();
    expect(() =>
      capabilityOrbitActionSchema.parse({ ...moon.actions[0], extra: true })
    ).toThrow();
  });

  it("rejects legacy visual keys including moons, URLs, and raw labels", () => {
    expect(ringed).toBeDefined();
    if (!ringed) return;
    const visual = ringed.visual;
    expect(() => sceneBodyVisualSchema.parse({ ...visual, moons: [] })).toThrow();
    expect(() => sceneBodyVisualSchema.parse({ ...visual, href: "https://example.com" })).toThrow();
    expect(() => sceneBodyVisualSchema.parse({ ...visual, label: "legacy" })).toThrow();
    expect(() =>
      sceneBodyVisualSchema.parse({
        ...visual,
        atmosphere: { ...visual.atmosphere, extra: 1 },
      })
    ).toThrow();
    expect(() =>
      sceneBodyVisualSchema.parse({
        ...visual,
        rings: [{ ...visual.rings[0], href: "https://example.com" }],
      })
    ).toThrow();
  });

  it("parses the builder output exactly", () => {
    expect(() => capabilityOrbitSchema.parse(dto)).not.toThrow();
  });
});

describe("private fixture serialization", () => {
  it("covers all eleven private fixtures and no others", () => {
    const actual = allMoons
      .filter((moon) => moon.private)
      .map((moon) => moon.slug)
      .sort();
    expect(actual).toEqual([...PRIVATE_FIXTURES].sort());
  });

  for (const slug of PRIVATE_FIXTURES) {
    it(`${slug} has exact recursive keys and no private repository material`, () => {
      const moon = moonBySlug.get(slug);
      const source = sourceBySlug.get(slug);
      expect(moon, slug).toBeDefined();
      expect(source, slug).toBeDefined();
      if (!moon || !source) return;

      expect(moon.slug).toBe(source.slug);
      expect(moon.displayName).toBe(source.displayName);
      expect(moon.outcome).toBe(source.outcome ?? source.tagline);
      expect(moon.private).toBe(true);
      expect(moon.actions).toEqual([
        {
          kind: "dossier",
          label: "Open case study",
          href: `/projects/${slug}`,
        },
      ]);

      const expectedPaths = [
        ...PRIVATE_MOON_PATHS,
        ...Array.from({ length: moon.visual.rings.length }, () => RING_PATHS).flat(),
      ].sort();
      expect(keyPaths(moon).sort()).toEqual(expectedPaths);

      const serialized = JSON.stringify(moon);
      const roundTripped = JSON.parse(serialized) as unknown;
      expect(keyPaths(roundTripped).sort()).toEqual(expectedPaths);
      expect(serialized).not.toMatch(/github\.com/i);
      expect(serialized).not.toMatch(/duketopceo\//i);
      expect(serialized).not.toMatch(/"repo(Name|Owner)"/);
      expect(serialized).not.toContain("latestRelease");
      expect(serialized).not.toContain('"moons"');
      expect(serialized).not.toContain("Pace-Server");
      expect(serialized).not.toContain("Luke-the-Duke-Blogger");

      // The legacy visual moon list is the private leak vector: no curated
      // moon label or href may survive in SceneBodyVisual.
      const visualJson = JSON.stringify(moon.visual);
      for (const legacyMoon of source.planetVisual?.moons ?? []) {
        expect(visualJson).not.toContain(legacyMoon.label);
        if (legacyMoon.href) expect(visualJson).not.toContain(legacyMoon.href);
      }
    });
  }
});