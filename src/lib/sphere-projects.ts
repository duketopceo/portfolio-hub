import { isCapabilityId, type CapabilityId } from "@/data/capability-meta";
import { isProjectLive, projectLiveHref } from "@/lib/deployments";
import { publicGithubUrl } from "@/lib/github-public-url";
import { DEFAULT_PIN_COUNT } from "@/lib/ranking-core";
import type { SphereInput } from "@/lib/sphere-layout";

export type SphereActionKind = "dossier" | "source" | "live";

export interface SphereAction {
  kind: SphereActionKind;
  label: string;
  href: string;
}

/** Serializable project facts the sphere needs; never repo identifiers. */
export type SphereProject = SphereInput & {
  capability: CapabilityId;
  outcome: string;
  actions: readonly SphereAction[];
};

/** Counts that explain the sphere/Work scope difference without private names. */
export interface SphereScope {
  sphereCount: number;
  publicCount: number;
}

type SphereSource = {
  slug: string;
  displayName: string;
  capability?: string;
  outcome?: string;
  tagline?: string;
  private?: boolean;
  repoName?: string;
  repoOwner?: string;
  siteOnly?: boolean;
  liveUrl?: string;
  demoUrl?: string;
  demoOffline?: boolean;
};

/**
 * Local dossier first, then only public actions that actually exist. Private
 * and unknown-visibility entries fail closed to the local action.
 */
function buildActions(project: SphereSource): SphereAction[] {
  const dossier: SphereAction = {
    kind: "dossier",
    label: "Open case study",
    href: `/projects/${project.slug}`,
  };
  if (project.private !== false) return [dossier];

  const actions = [dossier];
  if (!project.siteOnly && project.repoName) {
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
 * The sphere's props from a ranked project list. The whitelist keeps private
 * repository names, owners, and URLs out of the browser payload; the only
 * private-source external actions are omitted by `buildActions()`.
 */
export function toSphereProjects(
  ranked: readonly SphereSource[]
): SphereProject[] {
  const out: SphereProject[] = [];
  ranked.forEach((p, rank) => {
    if (!isCapabilityId(p.capability)) return;
    out.push({
      slug: p.slug,
      name: p.displayName,
      capability: p.capability,
      outcome: p.outcome ?? p.tagline ?? p.displayName,
      rank,
      lead: rank < DEFAULT_PIN_COUNT,
      actions: buildActions(p),
    });
  });
  return out;
}
