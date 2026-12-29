import "server-only";

import { z } from "zod";
import {
  CAPABILITY_IDS,
  capabilityMeta,
  isCapabilityId,
  type CapabilityId,
} from "@/data/capability-meta";
import { RANKING_PINS } from "@/data/ranking-pins";
import { listedProjects } from "@/lib/catalog";
import { isProjectLive, projectLiveHref } from "@/lib/deployments";
import { publicGithubUrl } from "@/lib/github-public-url";
import { PLANET_SURFACES } from "@/lib/planet-spec";
import { resolvePlanetVisual, type OrbitVisualTier } from "@/lib/planet-visual";
import { rankProjects } from "@/lib/ranking";
import type { EnrichedProject, ProjectConfig } from "@/lib/types";

/**
 * Strict server-built capability DTO (KTD3).
 *
 * The navigator receives only this whitelist: group metadata plus repository
 * records built from ranked listed projects. Private records use the curated
 * local slug/display name and a local dossier action only. Nothing here spreads
 * `EnrichedProject`, `planetVisual.moons`, repository identifiers, or release
 * data into the client payload.
 *
 * `server-only` makes an accidental client import a build error. Client modules
 * import type-only contracts from this file and the pure interaction reducer
 * from `orbit-interaction.ts`.
 */

const hex = z.string().regex(/^#[0-9a-fA-F]{6}$/, "expected a #RRGGBB colour");

/** Visual primitives only: no legacy moon labels, hrefs, or URLs. */
export const sceneBodyVisualSchema = z.strictObject({
  surface: z.enum(PLANET_SURFACES),
  palette: z.tuple([hex, hex, hex]),
  seed: z.number().int(),
  tilt: z.number(),
  rotationSpeed: z.number(),
  atmosphere: z.strictObject({
    strength: z.number(),
    color: hex,
  }),
  size: z.enum(["xs", "sm", "md", "lg", "xl"]),
  shape: z.enum(["sphere", "hex", "diamond", "cube"]),
  color: hex,
  rings: z.array(
    z.strictObject({
      color: hex,
      opacity: z.number(),
      tilt: z.number(),
      inner: z.number(),
      outer: z.number(),
      bands: z.number().int(),
    })
  ),
});

export type SceneBodyVisual = z.infer<typeof sceneBodyVisualSchema>;

export const capabilityOrbitActionSchema = z.strictObject({
  kind: z.enum(["dossier", "source", "live"]),
  label: z.string().min(1),
  href: z.string().min(1),
});

export type CapabilityOrbitAction = z.infer<typeof capabilityOrbitActionSchema>;

export const capabilityOrbitRepositorySchema = z.strictObject({
  slug: z.string().min(1),
  displayName: z.string().min(1),
  outcome: z.string().min(1),
  tagline: z.string(),
  groupId: z.enum(CAPABILITY_IDS),
  groupLabel: z.string().min(1),
  groupCount: z.number().int().nonnegative(),
  href: z.string().min(1),
  private: z.boolean(),
  pinned: z.boolean(),
  actions: z.array(capabilityOrbitActionSchema),
  visual: sceneBodyVisualSchema,
});

export type CapabilityOrbitRepository = z.infer<
  typeof capabilityOrbitRepositorySchema
>;

export const capabilityOrbitGroupSchema = z.strictObject({
  id: z.enum(CAPABILITY_IDS),
  label: z.string().min(1),
  short: z.string().min(1),
  description: z.string().min(1),
  count: z.number().int().nonnegative(),
  moons: z.array(capabilityOrbitRepositorySchema),
  publicMoonCount: z.number().int().nonnegative(),
  registry: z.strictObject({
    label: z.string().min(1),
    href: z.string().min(1),
  }),
});

export type CapabilityOrbitGroup = z.infer<typeof capabilityOrbitGroupSchema>;

export const capabilityOrbitSchema = z.strictObject({
  groups: z.array(capabilityOrbitGroupSchema),
});

export type CapabilityOrbitDTO = z.infer<typeof capabilityOrbitSchema>;

export const REGISTRY_LABEL_ALL = "View all in this capability";
export const REGISTRY_LABEL_PUBLIC = "View public work in this capability";

const DOSSIER_ACTION_LABEL = "Open case study";

function dossierHref(slug: string): string {
  return `/projects/${slug}`;
}

/** Local dossier first, then only public/live actions that actually exist. */
function buildActions(project: ProjectConfig): CapabilityOrbitAction[] {
  const dossier: CapabilityOrbitAction = {
    kind: "dossier",
    label: DOSSIER_ACTION_LABEL,
    href: dossierHref(project.slug),
  };

  // Private records never expose source or live actions, even when curated
  // `planetVisual.moons` contain public-looking hrefs.
  if (project.private) return [dossier];

  const actions: CapabilityOrbitAction[] = [dossier];

  // Site-only entries have no public repository to link to.
  if (!project.siteOnly) {
    const source = publicGithubUrl(false, project.repoName, project.repoOwner);
    if (source) {
      actions.push({ kind: "source", label: "View source", href: source });
    }
  }

  if (isProjectLive(project)) {
    const liveHref = projectLiveHref(project);
    if (liveHref) {
      actions.push({
        kind: "live",
        label: liveHref.startsWith("/") ? "Open demo" : "Open production",
        href: liveHref,
      });
    }
  }

  return actions;
}

/**
 * Resolve the existing planet visual, then copy only the primitive fields the
 * scene needs. `ResolvedPlanetVisual.moons` and any authored URLs/labels are
 * intentionally excluded.
 */
function toSceneBodyVisual(
  project: ProjectConfig,
  tier: OrbitVisualTier
): SceneBodyVisual {
  const visualSource: EnrichedProject = {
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
  };
  const resolved = resolvePlanetVisual(visualSource, tier);
  return sceneBodyVisualSchema.parse({
    surface: resolved.surface,
    palette: resolved.palette,
    seed: resolved.seed,
    tilt: resolved.tilt,
    rotationSpeed: resolved.rotationSpeed,
    atmosphere: resolved.atmosphere,
    size: resolved.size,
    shape: resolved.shape,
    color: resolved.color,
    rings: resolved.rings,
  });
}

function buildRepository(
  project: ProjectConfig,
  groupId: CapabilityId,
  groupCount: number,
  pinned: boolean
): CapabilityOrbitRepository {
  return {
    slug: project.slug,
    displayName: project.displayName,
    // Every preview needs an outcome line; curated `outcome` wins and the
    // tagline is the publish-safe fallback (also used for private entries).
    outcome: project.outcome ?? project.tagline,
    tagline: project.tagline,
    groupId,
    groupLabel: capabilityMeta[groupId].label,
    groupCount,
    href: dossierHref(project.slug),
    private: project.private,
    pinned,
    actions: buildActions(project),
    visual: toSceneBodyVisual(project, pinned ? "primary" : "secondary"),
  };
}

function assertCapability(project: ProjectConfig): asserts project is ProjectConfig & {
  capability: CapabilityId;
} {
  const raw: string | undefined = project.capability;
  if (raw === undefined || raw === "") {
    throw new Error(
      `capability-orbit: project "${project.slug}" has an empty capability`
    );
  }
  if (!isCapabilityId(raw)) {
    throw new Error(
      `capability-orbit: project "${project.slug}" has unknown capability "${raw}"`
    );
  }
}

/**
 * Build the navigator DTO from a ranked listed-project list.
 *
 * Defaults to `rankProjects(listedProjects())` so the server page cannot
 * accidentally pass components or earlier work. `pins` defaults to
 * `RANKING_PINS`; passing explicit values is supported for deterministic
 * tests. Group order is always `CAPABILITY_IDS`; moon order preserves rank.
 */
export function buildCapabilityOrbit(
  ranked: readonly ProjectConfig[] = rankProjects(listedProjects()),
  pins: readonly string[] = RANKING_PINS
): CapabilityOrbitDTO {
  for (const project of ranked) assertCapability(project);

  const pinSet = new Set(pins);
  const groups = CAPABILITY_IDS.map((id) => {
    const inGroup = ranked.filter((project) => project.capability === id);
    const meta = capabilityMeta[id];
    const privateCount = inGroup.filter((project) => project.private).length;

    return {
      id,
      label: meta.label,
      short: meta.short,
      description: meta.description,
      count: inGroup.length,
      moons: inGroup.map((project) =>
        buildRepository(project, id, inGroup.length, pinSet.has(project.slug))
      ),
      publicMoonCount: inGroup.length - privateCount,
      registry: {
        label: privateCount > 0 ? REGISTRY_LABEL_PUBLIC : REGISTRY_LABEL_ALL,
        href: `/projects?group=${id}`,
      },
    };
  });

  return capabilityOrbitSchema.parse({ groups });
}