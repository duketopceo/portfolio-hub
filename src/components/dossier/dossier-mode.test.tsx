import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import Page from "@/app/projects/[slug]/page";
import { listedProjects } from "@/lib/catalog";

const sentinels = vi.hoisted(() => ({
  timeline: "GITHUB-ACTIVITY-SENTINEL",
  readme: "<p>README-BODY-SENTINEL</p>",
  showcase: "SHOWCASE-MD-SENTINEL",
}));

const mocks = vi.hoisted(() => ({
  getProjectActivityTimeline: vi.fn(),
  fetchReadme: vi.fn(),
  enrichProjectActivity: vi.fn(),
}));

function enrich(slug: string) {
  const p = listedProjects().find((c) => c.slug === slug)!;
  return {
    ...p,
    stars: 12,
    forks: 3,
    openIssues: 1,
    lastCommitSha: "abc1234",
    lastCommitMessage: "ship it",
    lastCommitDate: "2026-12-01T00:00:00Z",
    lastUpdated: p.private ? "" : "2026-12-01T00:00:00Z",
    githubUrl: `https://github.com/${p.repoOwner ?? "duketopceo"}/${p.repoName}`,
  };
}

function activityFor(slug: string) {
  const at = "2026-12-29T12:00:00Z";
  const item = {
    id: "a1",
    kind: "commit",
    label: sentinels.timeline,
    url: "https://github.com/duketopceo/public/commit/a1",
    at,
  };
  return {
    slug,
    displayName: slug,
    private: false,
    headline: "Recent public activity",
    items: [item],
    days: [
      {
        date: "2026-12-29",
        prsOpened: 0,
        prsMerged: 0,
        reviews: 0,
        releases: 0,
        issuesOpened: 0,
        issuesClosed: 0,
        items: [item],
      },
    ],
    fetchedAt: at,
    source: "github",
  };
}

vi.mock("@/lib/github", () => ({
  getEnrichedProjects: async () => listedProjects().map((p) => enrich(p.slug)),
  fetchAllRepos: async () => [],
  fetchReadme: mocks.fetchReadme,
  enrichProjectActivity: mocks.enrichProjectActivity,
}));

vi.mock("@/lib/github-activity", () => ({
  getProjectActivityTimeline: mocks.getProjectActivityTimeline,
}));

beforeEach(() => {
  mocks.getProjectActivityTimeline.mockReset();
  mocks.getProjectActivityTimeline.mockImplementation(async (slug: string) => activityFor(slug));
  mocks.fetchReadme.mockReset();
  mocks.fetchReadme.mockResolvedValue(sentinels.readme);
  mocks.enrichProjectActivity.mockReset();
  mocks.enrichProjectActivity.mockImplementation(async (project) => project);
});

async function dossier(slug: string): Promise<string> {
  return renderToStaticMarkup(await Page({ params: Promise.resolve({ slug }) }));
}

const privateProjects = listedProjects().filter((project) => project.private);

describe("dossier mode", () => {
  it("keeps media rendering directly after the summary hero", async () => {
    const html = await dossier("kurultai");
    expect(html.indexOf('id="video"')).toBeGreaterThan(-1);
    expect(html.indexOf('class="cosmic-page dossier-page__two-col"')).toBeGreaterThan(
      html.indexOf('id="video"')
    );
  });

  it("renders a private hand-written showcase without repository activity, README, or runtime SHOWCASE content", async () => {
    const html = await dossier("khan");

    expect(html).toContain("Private source");
    expect(html).toContain('data-umami-section="Showcase card"');
    expect(html).not.toContain(sentinels.timeline);
    expect(html).not.toContain(sentinels.readme);
    expect(html).not.toContain(sentinels.showcase);
    expect(html).not.toContain("GitHub activity");
    expect(html).not.toContain("dossier-timeline");
    expect(html).not.toContain("Last activity");
    expect(html).not.toContain("https://github.com/duketopceo/Khan");
    expect(mocks.getProjectActivityTimeline).not.toHaveBeenCalled();
    expect(mocks.fetchReadme).not.toHaveBeenCalled();
    expect(mocks.enrichProjectActivity).not.toHaveBeenCalled();
  });

  it("keeps a private entry without a hand-written showcase restricted with no activity, README, or runtime SHOWCASE", async () => {
    const html = await dossier("homelab");

    expect(html).toContain("Restricted survey");
    expect(html).not.toContain("GitHub activity");
    expect(html).not.toContain("dossier-timeline");
    expect(html).not.toContain('id="dossier-readme-');
    expect(html).not.toContain('id="dossier-showcase-');
    expect(html).not.toContain(sentinels.timeline);
    expect(html).not.toContain(sentinels.readme);
    expect(html).not.toContain(sentinels.showcase);
    expect(html).not.toContain("Last activity");
    expect(mocks.getProjectActivityTimeline).not.toHaveBeenCalled();
    expect(mocks.fetchReadme).not.toHaveBeenCalled();
    expect(mocks.enrichProjectActivity).not.toHaveBeenCalled();
  });

  it("applies the private publication boundary to all nine private fixtures", async () => {
    expect(privateProjects).toHaveLength(9);

    for (const project of privateProjects) {
      const html = await dossier(project.slug);
      const repoUrl = `https://github.com/${project.repoOwner}/${project.repoName}`;

      expect(html, project.slug).not.toContain("GitHub activity");
      expect(html, project.slug).not.toContain("dossier-timeline");
      expect(html, project.slug).not.toContain('id="dossier-readme-');
      expect(html, project.slug).not.toContain('id="dossier-showcase-');
      expect(html, project.slug).not.toContain("Last activity");
      expect(html, project.slug).not.toContain(repoUrl);
      expect(html, project.slug).not.toContain(sentinels.timeline);
      expect(html, project.slug).not.toContain(sentinels.readme);
      expect(html, project.slug).not.toContain(sentinels.showcase);
      expect(html, project.slug).not.toContain("Demo recording unavailable");
      expect(html, project.slug).not.toContain("Release video unavailable");

      if (project.showcase) {
        expect(html, project.slug).toContain('data-umami-section="Showcase card"');
      } else {
        expect(html, project.slug).toContain("Restricted survey");
      }
    }

    expect(mocks.getProjectActivityTimeline).not.toHaveBeenCalled();
    expect(mocks.fetchReadme).not.toHaveBeenCalled();
    expect(mocks.enrichProjectActivity).not.toHaveBeenCalled();
  });

  it("preserves public activity and README rendering", async () => {
    const html = await dossier("kurultai");

    expect(html).toContain("GitHub activity");
    expect(html).toContain('id="timeline-kurultai"');
    expect(html).toContain("https://github.com/duketopceo/public/commit/a1");
    expect(html).toContain(sentinels.readme);
    expect(html).toContain('id="dossier-readme-kurultai"');
    expect(html).toContain("Last activity");
    expect(mocks.getProjectActivityTimeline).toHaveBeenCalledWith("kurultai");
    expect(mocks.fetchReadme).toHaveBeenCalled();
    expect(mocks.enrichProjectActivity).toHaveBeenCalled();
  });

  it("has no runtime SHOWCASE.md fetch path", async () => {
    const github = await vi.importActual<Record<string, unknown>>("@/lib/github");
    expect("fetchShowcaseMd" in github).toBe(false);
  });
});