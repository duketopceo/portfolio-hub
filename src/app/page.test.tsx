import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { projectConfigs } from "@/data/projects";
import { RANKING_PINS } from "@/data/ranking-pins";
import { CAPABILITY_IDS, capabilityMeta } from "@/data/capability-meta";
import { rankProjects } from "@/lib/ranking";
import { isListedProject } from "@/lib/catalog-filter";
import type { EnrichedProject } from "@/lib/types";

const enriched = vi.hoisted(() => ({ all: [] as unknown[] }));

// GravityMap pushes /projects?group= through the app router; server render has no router mounted.
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: () => {} }) }));
vi.mock("@/lib/github", () => ({
  getEnrichedProjects: async () => enriched.all,
}));
vi.mock("@/lib/github-activity", () => ({
  getSignalActivity: async () => ({
    payloads: [],
    contributions: [],
    fetchedAt: "2026-11-10T12:00:00.000Z",
    source: "fixture",
    publicSlugs: [],
    totalProjects: 35,
  }),
}));

// getEnrichedProjects returns listed projects only (src/lib/github.ts).
enriched.all = projectConfigs.filter(isListedProject).map((p) => ({
  ...p,
  repo: null,
  stars: 0,
  language: null,
  languages: [],
  forks: 0,
  openIssuesCount: 0,
  ciStatus: null,
  lastUpdated: "",
  githubUrl: p.private ? null : `https://github.com/duketopceo/${p.repoName}`,
})) as unknown as EnrichedProject[];

async function home(): Promise<string> {
  const { default: Page } = await import("@/app/page");
  return renderToStaticMarkup(await Page());
}

describe("home layout", () => {
  it("renders the four pinned projects before the signal section", async () => {
    const html = await home();
    const signal = html.indexOf("home-transmissions-heading");
    expect(signal).toBeGreaterThan(-1);
    const cards = [...html.matchAll(/<article class="lead-card"[^>]*data-lead-rank="(\d)"[\s\S]*?<\/article>/g)];
    expect(cards.map((m) => m[1])).toEqual(["1", "2", "3", "4"]);
    cards.forEach((m, i) => {
      expect(m[0]).toContain(`href="/projects/${RANKING_PINS[i]}`);
      expect(m.index!).toBeLessThan(signal);
    });
  });

  it("never renders a private project's repository path or GitHub URL", async () => {
    const html = await home();
    for (const p of projectConfigs.filter((c) => c.private)) {
      expect(html).not.toContain(`github.com/duketopceo/${p.repoName}`);
      expect(html).not.toContain(`duketopceo/${p.repoName}`);
    }
  });

  it("drops the orbit poster and its map", async () => {
    const html = await home();
    expect(html).not.toContain("poster__");
    expect(html).not.toContain("solar-system");
  });

  it("gives lead cards with and without video the same structure", async () => {
    const html = await home();
    const cards = [...html.matchAll(/<article class="lead-card"[\s\S]*?<\/article>/g)].map((m) => m[0]);
    expect(cards).toHaveLength(RANKING_PINS.length);
    const shape = (c: string) =>
      [...c.matchAll(/class="(lead-card__[a-z-]+)/g)]
        .map((m) => m[1])
        .filter((c) =>
          ["lead-card__figure", "lead-card__body", "lead-card__kicker", "lead-card__title", "lead-card__outcome", "lead-card__proof", "lead-card__stack", "lead-card__cta"].includes(c)
        );
    expect(shape(cards[1])).toEqual(shape(cards[0]));
    cards.slice(2).forEach((c) => expect(shape(c)).toEqual(shape(cards[0])));
  });

  it("orders each lead card outcome, proof, stack", async () => {
    const html = await home();
    const cards = [...html.matchAll(/<article class="lead-card"[\s\S]*?<\/article>/g)].map((m) => m[0]);
    expect(cards).toHaveLength(RANKING_PINS.length);
    for (const c of cards) {
      const outcome = c.indexOf("lead-card__outcome");
      const proof = c.indexOf("lead-card__proof");
      const stack = c.indexOf("lead-card__stack");
      expect(outcome).toBeGreaterThan(-1);
      expect(proof).toBeGreaterThan(outcome);
      expect(stack).toBeGreaterThan(proof);
      // proof is a link even when no number exists
      expect(c.slice(proof, stack)).toMatch(/href="/);
    }
  });

  it("leads with the words, then the map, the flagships, the signal and the close", async () => {
    const html = await home();
    const order = [
      'class="landing"',
      "landing__words",
      "landing__map",
      "home-flagships-heading",
      "home-transmissions-heading",
      "home-close",
    ].map((k) => html.indexOf(k));
    expect(order.every((n) => n > -1)).toBe(true);
    expect(order.every((n, i, a) => i === 0 || n > a[i - 1])).toBe(true);
    expect(html.match(/<h1[ >]/g)).toHaveLength(1);
    expect(html).toMatch(/Luke\s*<br\/>\s*Kimball/);
  });

  it("answers role, stack, location and contact in the first screen", async () => {
    const html = await home();
    const words = html.slice(html.indexOf("landing__words"), html.indexOf("landing__map"));
    expect(words).toContain("Applied AI engineer");
    expect(words).toMatch(/Python · TypeScript · Rust · Go/);
    expect(words).toContain("Provo, UT");
    expect(words).toContain("Open to remote");
    const resume = words.indexOf('href="/resume"');
    const email = words.indexOf('href="mailto:hello@luke-the-duke.com"');
    const github = words.indexOf('href="https://github.com/duketopceo"');
    expect(resume).toBeGreaterThan(-1);
    expect(email).toBeGreaterThan(resume);
    expect(github).toBeGreaterThan(email);
    // Resume is the primary action: no secondary modifier on it.
    expect(words.slice(words.lastIndexOf("<a", resume), resume)).not.toContain("detail-cta--secondary");
  });

  it("shows one measured result in the first screen, linked to its method", async () => {
    const html = await home();
    const words = html.slice(html.indexOf("landing__words"), html.indexOf("landing__map"));
    expect(words).toContain("14 of 16 runs (88%)");
    expect(words).toContain('href="/projects/orchestral#evidence"');
  });

  it("shows only the four flagships as cards, and no full project grid", async () => {
    const html = await home();
    expect(html).not.toContain('id="project-catalog"');
    expect(html).not.toContain("category-group");
    const cards = [...html.matchAll(/<article class="lead-card[^"]*"[^>]*data-variant="([a-z]+)"/g)];
    expect(cards.map((m) => m[1])).toEqual(RANKING_PINS.map(() => "flagship"));
  });

  it("links to the archive with the count of public listed projects", async () => {
    const html = await home();
    const publicCount = projectConfigs.filter((p) => isListedProject(p) && !p.private).length;
    expect(html).toContain(`All ${publicCount} public projects`);
    expect(html).toMatch(/href="\/projects"[^>]*>[^<]*All \d+ public projects/);
  });

  it("puts every listed project on the map, in one group each", async () => {
    const html = await home();
    const map = html.slice(html.indexOf("landing__map"), html.indexOf("home-flagships-heading"));
    expect(map).toContain('aria-label="Lead projects at the centre, capability groups around them"');
    // Both the wide and the tall rendering are in the markup (CSS shows one: no hydration flash).
    expect(map).toContain("svgWide");
    expect(map).toContain("svgTall");
    const all = [...map.matchAll(/role="button"[^>]*aria-label="([^"]+), (\d+) projects\. Show this group\."/g)];
    expect(all).toHaveLength(CAPABILITY_IDS.length * 2);
    const groups = all.slice(0, CAPABILITY_IDS.length);
    expect(all.slice(CAPABILITY_IDS.length).map((m) => m[1])).toEqual(groups.map((m) => m[1]));
    expect(groups.map((m) => m[1].replaceAll("&amp;", "&"))).toEqual(CAPABILITY_IDS.map((id) => capabilityMeta[id].label));
    const ranked = rankProjects(projectConfigs);
    expect(groups.reduce((n, m) => n + Number(m[2]), 0)).toBe(ranked.length);
    for (const p of ranked) expect(map).toContain(`href="/projects/${p.slug}"`);
  });

});
