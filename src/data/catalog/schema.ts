import { z } from "zod";
import { CAPABILITY_IDS } from "../capability-meta";
import { PLANET_SURFACES, SPEC_LIMITS } from "../../lib/planet-spec";

/**
 * One catalog entry = one JSON file. Ownership is split (KTD1):
 *  - `curated` is human-owned copy and placement; the sync never writes it.
 *  - `github` is bot-owned facts; fields stay absent/null until the sync fills them.
 */

const hex = z.string().regex(/^#[0-9a-fA-F]{6}$/, "expected a #RRGGBB colour");

const planetRing = z.strictObject({
  color: hex.optional(),
  opacity: z.number().min(0).max(1).optional(),
  tilt: z.number().min(SPEC_LIMITS.tilt[0]).max(SPEC_LIMITS.tilt[1]).optional(),
  inner: z.number().min(SPEC_LIMITS.ringInner[0]).max(SPEC_LIMITS.ringInner[1]).optional(),
  outer: z.number().min(SPEC_LIMITS.ringOuter[0]).max(SPEC_LIMITS.ringOuter[1]).optional(),
  bands: z.number().int().min(SPEC_LIMITS.ringBands[0]).max(SPEC_LIMITS.ringBands[1]).optional(),
});

const planetMoon = z.strictObject({
  label: z.string(),
  kind: z.enum(["subproject", "live", "stack"]),
  href: z.string().optional(),
});

const planetVisual = z.strictObject({
  size: z.enum(["xs", "sm", "md", "lg", "xl"]).optional(),
  shape: z.enum(["sphere", "hex", "diamond", "cube"]).optional(),
  color: hex.optional(),
  surface: z.enum(PLANET_SURFACES).optional(),
  palette: z.tuple([hex, hex, hex]).optional(),
  seed: z.number().int().min(0).max(100000).optional(),
  tilt: z.number().min(SPEC_LIMITS.tilt[0]).max(SPEC_LIMITS.tilt[1]).optional(),
  rotationSpeed: z
    .number()
    .min(SPEC_LIMITS.rotationSpeed[0])
    .max(SPEC_LIMITS.rotationSpeed[1])
    .optional(),
  atmosphere: z
    .strictObject({
      strength: z.number().min(SPEC_LIMITS.atmosphere[0]).max(SPEC_LIMITS.atmosphere[1]).optional(),
      color: hex.optional(),
    })
    .optional(),
  rings: z.array(planetRing).optional(),
  moons: z.array(planetMoon).optional(),
});

const mediaAsset = z.strictObject({
  url: z.string(),
  poster: z.string().optional(),
  /** Path under the site origin, e.g. /media/captions/<slug>-release.vtt */
  captions: z.string().optional(),
  transcript: z.string(),
  /** Set once Luke has reviewed the contact sheet (docs/MEDIA.md, step 5). */
  sanitized: z.literal(true).optional(),
});

const mediaSlot = z.union([mediaAsset, z.literal("to-record"), z.literal("n/a")]);

const media = z.strictObject({ release: mediaSlot, demo: mediaSlot });

const showcase = z.strictObject({
  whatItIs: z.string(),
  whoItsFor: z.string(),
  whatLukeBuilt: z.string(),
  stack: z.array(z.string()),
  status: z.string(),
  problem: z.string().optional(),
  approach: z.string().optional(),
  /** Hand-written prose section (showcase.architecture); curated.architecture is the one-line pipeline summary. */
  architecture: z.string().optional(),
  outcomes: z.string().optional(),
});

/** Readiness tier (docs/showcase/readiness-tiers.md): A full video, B short video of at least 15 s, C GIF only. */
export const SHOWCASE_TIERS = ["A", "B", "C"] as const;

/** Muted autoplay-style loop (MP4 or WebM preferred over GIF for weight) plus its still poster. */
const showcaseLoop = z.strictObject({
  /** Path under the site origin or a media-host URL; .mp4, .webm or .gif. */
  url: z.string().min(1),
  /** Still frame shown before play and under reduced motion. Required so the slot never shows a blank frame. */
  poster: z.string().min(1),
  /** One line of what the loop shows, used as the accessible name. */
  alt: z.string().min(1),
});

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "expected YYYY-MM-DD");

/** Beginning to where it is to what is left. Every entry names its source; unsourced entries stay empty. */
const showcaseRoadmap = z.strictObject({
  started: z.strictObject({ date: isoDate, summary: z.string().min(1) }),
  done: z.array(z.string().min(1)).min(1),
  next: z.array(z.string().min(1)),
  /** Where the facts come from (repo file or catalog field and the date read). */
  source: z.string().min(1),
});

/**
 * Showcase card slots (docs/showcase). Separate from `showcase`, which is the
 * private entries' hand-written card with required copy. All fields are
 * optional except `tier`; cards render without any media.
 */
const showcaseCard = z.strictObject({
  tier: z.enum(SHOWCASE_TIERS),
  /** Static themed poster; absent means the generated deterministic poster. */
  thumbnail: z.string().min(1).optional(),
  /** Honest description of the thumbnail image (what it actually shows). */
  thumbnailAlt: z.string().min(1).optional(),
  gif: showcaseLoop.optional(),
  /** Narrated video; reuses the media-asset shape (transcript required). */
  video: mediaAsset.optional(),
  /** Technologies and skills the project demonstrates, taken from the catalog stack. */
  skills: z.array(z.string().min(1)).min(1).optional(),
  roadmap: showcaseRoadmap.optional(),
});

/** One verifiable figure (KD4): omitted when it cannot be measured, never estimated. */
const measuredItem = z.strictObject({
  label: z.string().min(1),
  value: z.string().min(1),
  /** Where the number comes from: a run report or command, without secrets or paths. */
  source: z.string().min(1),
  /** ISO date of the run. */
  measuredOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  method: z.string().min(1),
});

/** Flagship case study (plan 2026-12-16 U7): four short paragraphs, Luke-edited. */
const caseStudy = z.strictObject({
  problem: z.string().min(1),
  approach: z.string().min(1),
  /** One trade-off: what was chosen, over what, and why. */
  decision: z.string().min(1),
  /** Outcome in words; any number must already be a `measured` entry. */
  result: z.string().min(1),
});

export const curatedSchema = z.strictObject({
  displayName: z.string().min(1),
  tagline: z.string(),
  description: z.string(),
  category: z.enum(["finance", "ai", "osint", "infra", "apps", "data"]),
  /** Capability group (KD2). Required for listed entries (a test enforces it). */
  capability: z.enum(CAPABILITY_IDS).optional(),
  type: z.enum(["app", "library", "infra", "experiment", "platform"]),
  featured: z.boolean(),
  /** One factual sentence: what the project achieves, shown first on lead cards. */
  outcome: z.string().optional(),
  /** Recorded measurements shown as proof on the lead card and dossier. */
  measured: z.array(measuredItem).optional(),
  caseStudy: caseStudy.optional(),
  private: z.boolean(),
  techStack: z.array(z.string()),
  highlights: z.array(z.string()),
  orbitTier: z.enum(["featured", "secondary", "catalog-only"]).optional(),
  planetVisual: planetVisual.optional(),
  liveUrl: z.string().optional(),
  demoUrl: z.string().optional(),
  media,
  showcase: showcase.optional(),
  showcaseCard: showcaseCard.optional(),
  parentSlug: z.string().optional(),
  era: z.literal("earlier").optional(),
  embeddable: z.boolean().optional(),
  demoOffline: z.boolean().optional(),
  subdomain: z.string().optional(),
  previewImages: z.array(z.string()).optional(),
  architecture: z.string().optional(),
  businessContext: z.string().optional(),
  scopeAndScale: z.string().optional(),
  engineeringDecisions: z.array(z.string()).optional(),
  siteOnly: z.boolean().optional(),
  finishLine: z.string().optional(),
});

export const githubSchema = z.strictObject({
  repoName: z.string().min(1),
  owner: z.string().min(1),
  node_id: z.string().nullish(),
  /** UTC calendar date (YYYY-MM-DD) normalized from GitHub's createdAt. */
  createdAt: isoDate.nullish(),
  description: z.string().nullish(),
  topics: z.array(z.string()).nullish(),
  homepage: z.string().nullish(),
  isFork: z.boolean().nullish(),
  isArchived: z.boolean().nullish(),
  readmeLength: z.number().int().nullish(),
  commitCount: z.number().int().nullish(),
  lastCommitMonth: z.string().nullish(),
  latestRelease: z.string().nullish(),
});

export const catalogEntrySchema = z.strictObject({
  slug: z.string().regex(/^[a-z0-9][a-z0-9-]*$/),
  /** Position in the rendered `projectConfigs` array (ascending). */
  order: z.number().int().nonnegative(),
  curated: curatedSchema,
  github: githubSchema,
});

export type CatalogEntry = z.infer<typeof catalogEntrySchema>;
