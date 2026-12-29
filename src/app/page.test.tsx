import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { projectConfigs } from "@/data/projects";
import { RANKING_PINS } from "@/data/ranking-pins";
import { CAPABILITY_IDS, capabilityMeta } from "@/data/capability-meta";
import { rankProjects } from "@/lib/ranking";
import { listedProjects } from "@/lib/catalog";
import { isListedProject } from "@/lib/catalog-filter";
import type { EnrichedProject } from "@/lib/types";

const enriched = vi.hoisted(() => ({ all: [] as unknown[] }));

// The strict DTO builder is server-only; Vitest has no Next bundler alias.
vi.mock("server-only", () => ({}));
// Client children may call the app router during server render.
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

function section(html: string, startMarker: string, endMarker: string): string {
  const start = html.indexOf(startMarker);
  const end = html.indexOf(endMarker, start + startMarker.length);
  expect(start).toBeGreaterThan(-1);
  expect(end).toBeGreaterThan(start);
  return html.slice(start, end);
}

function renderedText(markup: string): string {
  return markup
    .replace(/<[^>]*>/g, " ")
    .replace(/&#x27;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&");
}

describe("home layout", () => {
  it("renders the four pinned projects as editorial rows", async () => {
    const html = await home();
    const work = section(html, "home-work-heading", "home-proof-heading");
    const rows = [
      ...work.matchAll(
        /<article class="ds-project-row"[\s\S]*?<\/article>/g
      ),
    ].map((match) => match[0]);

    expect(rows).toHaveLength(RANKING_PINS.length);
    rows.forEach((row, index) => {
      expect(row).toContain(`Rank ${index + 1}`);
      expect(row).toContain(`href="/projects/${RANKING_PINS[index]}"`);
    });
    expect(work).not.toContain("lead-card");
    expect(work).not.toContain("ds-metric-row");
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

  it("orders the hero and the five below-hero sections", async () => {
    const html = await home();
    const order = [
      'class="home-hero"',
      "home-hero__masthead",
      "home-hero__orbit",
      "home-work-heading",
      "home-proof-heading",
      "home-capabilities-heading",
      "home-activity-heading",
      "home-contact-heading",
    ].map((marker) => html.indexOf(marker));
    expect(order.every((index) => index > -1)).toBe(true);
    expect(order.every((index, i, all) => i === 0 || index > all[i - 1])).toBe(
      true
    );
    expect(html.match(/<h1[ >]/g)).toHaveLength(1);
    expect(html).toMatch(/Luke Kimball/);
  });

  it("answers role, stack, location and contact in the first screen", async () => {
    const html = await home();
    const words = html.slice(
      html.indexOf("home-hero__masthead"),
      html.indexOf("home-hero__orbit")
    );
    expect(words).toContain("Applied AI engineer");
    expect(words).toMatch(/Python, TypeScript, Rust, Go/);
    expect(words).toContain("Provo, UT");
    expect(words).toContain("Open to remote");
    const resume = words.indexOf('href="/resume"');
    const email = words.indexOf('href="mailto:hello@luke-the-duke.com"');
    const github = words.indexOf('href="https://github.com/duketopceo"');
    expect(resume).toBeGreaterThan(-1);
    expect(email).toBeGreaterThan(resume);
    expect(github).toBeGreaterThan(email);
    // Resume is the primary action: no secondary modifier on it.
    expect(words.slice(words.lastIndexOf("<a", resume), resume)).not.toContain(
      "detail-cta--secondary"
    );
  });

  it("keeps measured proof out of the masthead and below the orbit", async () => {
    const html = await home();
    const hero = section(html, 'class="home-hero"', 'class="home-work"');
    expect(hero).not.toContain("14 of 16 runs (88%)");
    expect(hero).not.toContain('href="/projects/orchestral#evidence"');
    const proof = section(html, "home-proof-heading", "home-capabilities-heading");
    expect(proof).toContain("14 of 16 runs (88%)");
    expect(proof).toContain('id="home-proof-orchestral-heading"');
  });

  it("does not render a full project grid or the retired lead cards", async () => {
    const html = await home();
    expect(html).not.toContain('id="project-catalog"');
    expect(html).not.toContain("category-group");
    expect(html).not.toContain("lead-card");
  });

  it("links to the archive with the count of public listed projects", async () => {
    const html = await home();
    const publicCount = projectConfigs.filter(
      (p) => isListedProject(p) && !p.private
    ).length;
    expect(html).toContain(`All ${publicCount} public projects`);
    expect(html).toMatch(
      /href="\/projects"[^>]*>[^<]*All \d+ public projects/
    );
  });

  it("renders the complete capability navigator in the initial HTML", async () => {
    const html = await home();
    const mapStart = html.indexOf("home-hero__orbit");
    // Bound the hero by the next page region so this assertion stays independent
    // of which below-hero sections a given homepage revision renders.
    const mapEnd = html.indexOf('class="home-work"', mapStart);
    expect(mapStart).toBeGreaterThan(-1);
    expect(mapEnd).toBeGreaterThan(mapStart);
    const map = html.slice(mapStart, mapEnd);

    expect(html.match(/data-capability-orbit=""/g)).toHaveLength(1);
    expect(map).toContain('aria-label="Capability repository navigator"');
    expect(map.match(/data-fallback-group=/g)).toHaveLength(
      CAPABILITY_IDS.length
    );
    expect(map.match(/data-tree="fallback"/g)).toHaveLength(1);
    expect(map).not.toContain("<canvas");
    expect(map).not.toContain("svgWide");
    expect(map).not.toContain("svgTall");
    expect(map).not.toContain("gravity-group");

    // The one SSR fallback is the complete accessible destination set.
    const renderedSlugs = [...map.matchAll(/href="\/projects\/([^"?#]+)"/g)]
      .map((match) => match[1])
      .sort();
    const listedSlugs = rankProjects(listedProjects())
      .map((project) => project.slug)
      .sort();
    expect(renderedSlugs).toEqual(listedSlugs);
  });
});

describe("home evidence and capabilities", () => {
  it("groups every measured record under its project with source labels intact", async () => {
    const html = await home();
    const proof = section(
      html,
      "home-proof-heading",
      "home-capabilities-heading"
    );
    const measuredProjects = projectConfigs.filter(
      (project) => (project.measured ?? []).length > 0
    );
    const expectedRecords = measuredProjects.flatMap(
      (project) => project.measured ?? []
    );

    const evidenceSlugs = [
      ...proof.matchAll(/data-evidence-project="([^"]+)"/g),
    ].map((match) => match[1]);
    expect(evidenceSlugs.sort()).toEqual(
      measuredProjects.map((project) => project.slug).sort()
    );
    expect(expectedRecords.length).toBeGreaterThan(0);

    for (const project of measuredProjects) {
      const start = proof.indexOf(
        `data-evidence-project="${project.slug}"`
      );
      const end = proof.indexOf("</section>", start);
      const group = proof.slice(start, end);
      const text = renderedText(group);

      expect(group).toContain(
        `<h3 id="home-proof-${project.slug}-heading" class="home-proof__project">${project.displayName}</h3>`
      );
      for (const record of project.measured ?? []) {
        expect(text).toContain(record.label);
        expect(text).toContain(record.value);
        expect(text).toContain(record.method);
        expect(text).toContain(record.source);
        expect(text).toContain(record.measuredOn);
        expect(group).not.toContain(
          `${project.displayName} · ${record.label}`
        );
      }
    }
  });

  it("renders exactly the three approved capability rows with real project links", async () => {
    const html = await home();
    const capabilities = section(
      html,
      "home-capabilities-heading",
      "home-activity-heading"
    );
    const ids = [
      ...capabilities.matchAll(/data-capability="([^"]+)"/g),
    ].map((match) => match[1]);

    expect(ids).toEqual(CAPABILITY_IDS.slice(0, 3));
    for (const id of CAPABILITY_IDS.slice(0, 3)) {
      const meta = capabilityMeta[id];
      const start = capabilities.indexOf(`data-capability="${id}"`);
      const end = capabilities.indexOf("</article>", start);
      const row = capabilities.slice(start, end);
      expect(renderedText(row)).toContain(meta.label);
      expect(renderedText(row)).toContain(meta.description);
      expect(row).toMatch(/href="\/projects\/[a-z0-9-]+"/);
    }
  });

  it("gives capability project links a 45px minimum touch target", () => {
    const css = readFileSync("src/app/globals.css", "utf8");
    const targetRule = css.match(/\.home-capability__projects a\s*\{([^}]*)\}/);

    expect(targetRule, "capability project link rule").not.toBeNull();
    expect(targetRule?.[1]).toMatch(/display:\s*inline-flex/);
    expect(targetRule?.[1]).toMatch(/align-items:\s*center/);
    expect(targetRule?.[1]).toMatch(/justify-content:\s*center/);
    expect(targetRule?.[1]).toMatch(/min-width:\s*2\.8125rem/);
    expect(targetRule?.[1]).toMatch(/min-height:\s*2\.75rem/);
  });
});

describe("home activity and contact", () => {
  it("renders the activity ledger with a real fallback and as-of date", async () => {
    const html = await home();
    const activity = section(
      html,
      "home-activity-heading",
      "home-contact-heading"
    );

    expect(activity).toContain("ds-activity-ledger");
    expect(activity).toContain('href="/projects"');
    expect(activity).toContain("All");
    expect(activity).toContain("public projects");
    expect(activity).toContain("2026-11-10");
    expect(activity).not.toContain("signal__row");
    expect(activity).not.toContain("home-transmissions-heading");
  });

  it("closes with the published Hire copy and real contact actions", async () => {
    const html = await home();
    const contact = html.slice(html.indexOf("home-contact-heading"));
    const text = renderedText(contact);

    expect(text).toContain("Open to the right role");
    expect(text).toContain("Hiring for a role like this?");
    expect(text).toContain(
      "Send the role, scope, and decision timeline. The portfolio carries the technical evidence; email starts the conversation."
    );
    expect(contact).toContain('href="mailto:hello@luke-the-duke.com"');
    expect(contact).toContain('href="/resume"');
    expect(contact).toContain('href="/about"');
    expect(contact).not.toContain('href="/hire"');
    expect(contact).not.toContain("Bring the role, problem, and timeline");
  });
});
