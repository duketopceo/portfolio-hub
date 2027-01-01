import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import Page from "@/app/projects/[slug]/page";
import { listedProjects } from "@/lib/catalog";
import { toClientProject } from "@/lib/client-project";
import type { EnrichedProject } from "@/lib/types";
import type { ProjectActivityPayload } from "@/lib/github-activity-types";
import { DossierActivityTimeline } from "./DossierActivityTimeline";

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

function activityFor(slug: string): ProjectActivityPayload {
  const at = "2026-12-29T12:00:00Z";
  const item = {
    id: "a1",
    kind: "pr_merged" as const,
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
  it("places case study, media and demo inside the dossier body in order", async () => {
    const html = await dossier("kurultai");
    const body = html.indexOf('class="cosmic-page dossier-page__two-col');
    const caseStudy = html.indexOf('id="case-study"');
    const video = html.indexOf('id="video"');
    const demo = html.indexOf('id="demo"');

    expect(body).toBeGreaterThan(-1);
    expect(caseStudy).toBeGreaterThan(body);
    expect(video).toBeGreaterThan(caseStudy);
    expect(demo).toBeGreaterThan(video);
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

  it("applies the private publication boundary to all eleven private fixtures", async () => {
    expect(privateProjects).toHaveLength(11);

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

  it("renders a flagship problem once when the at-a-glance summarizes it", async () => {
    const html = await dossier("orchestral");
    const problem = listedProjects().find(
      (project) => project.slug === "orchestral",
    )!.caseStudy!.problem;

    expect(html.split(problem)).toHaveLength(2);
    expect(html).toContain('id="case-study"');
    expect(html).toContain("One hard decision");
  });

  it("does not repeat measured values outside the at-a-glance and evidence", async () => {
    for (const slug of ["orchestral", "argus"]) {
      const project = listedProjects().find(
        (candidate) => candidate.slug === slug,
      )!;
      const html = await dossier(slug);

      for (const record of project.measured ?? []) {
        // DossierEvidence renders the exact value once. The at-a-glance result
        // may repeat it in narrative prose, but the condensed CaseStudy must
        // not add another copy.
        const expectedCount = project.caseStudy!.result.includes(record.value)
          ? 2
          : 1;
        expect(
          html.split(record.value).length - 1,
          `${slug}: ${record.label}`,
        ).toBe(expectedCount);
      }
    }
  });

  it("renders the public README inside a closed native disclosure", async () => {
    const html = await dossier("kurultai");

    expect(html).toContain('id="dossier-readme-kurultai"');
    expect(html).toContain("Read documentation");
    expect(html).toContain(sentinels.readme);
    expect(html).toMatch(/<details[^>]*>\s*<summary[^>]*>Read documentation<\/summary>/);
    expect(html).not.toMatch(/<details[^>]*\bopen\b/);
    expect(html).toContain("View source on GitHub");
    expect(html).toContain('href="https://github.com/duketopceo/kurultai"');
  });

  it("places the showcase in its own full-width grid row after the sidebar", async () => {
    const html = await dossier("rts-skyrim");
    const asideEnd = html.indexOf("</aside>");
    const showcaseStart = html.indexOf(
      'class="ds-plate dossier-page__showcase"',
    );

    expect(asideEnd).toBeGreaterThan(-1);
    expect(showcaseStart).toBeGreaterThan(asideEnd);
    expect(html.slice(showcaseStart)).toContain(
      'class="dossier-showcase__grid"',
    );
    expect(html).toContain('class="dossier-showcase__label"');
  });

  it("keeps demo anchors, captions, and related navigation", async () => {
    const html = await dossier("argus");

    expect(html).toContain('id="demo"');
    expect(html).toContain('id="demo-heading"');
    expect(html).toContain("A launch film for Argus");
    expect(html).toContain("Related projects");
    expect(html).toContain('aria-label="Adjacent projects"');
    expect(html).toMatch(/href="\/projects\/[a-z0-9-]+"/);
  });

  it("keeps public component anchors and source links", async () => {
    const html = await dossier("agent-zero-plugins");

    expect(html).toContain('id="components"');
    expect(html).toContain(
      'href="https://github.com/duketopceo/a0-plugin-device-sync"',
    );
  });

  it("omits empty optional case-study, media, architecture and services sections", async () => {
    const dixi = await dossier("dixi");
    const omaseal = await dossier("omaseal");

    expect(dixi).not.toContain('id="case-study"');
    expect(dixi).not.toContain('id="video"');
    expect(dixi).not.toContain(">Architecture<");
    expect(omaseal).not.toContain('id="dossier-services-omaseal"');
  });

  it("renders no activity heading when a public payload has no activity", () => {
    const config = listedProjects().find((p) => p.slug === "dixi")!;
    const project: EnrichedProject = {
      ...config,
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
    const activity = { ...activityFor("dixi"), items: [], days: [] };

    expect(
      renderToStaticMarkup(
        <DossierActivityTimeline project={project} activity={activity} />,
      ),
    ).toBe("");
  });

  it("strips private repository identifiers from the client project payload", () => {
    for (const slug of ["kate", "pace-server", "khan"]) {
      const config = privateProjects.find((p) => p.slug === slug)!;
      const client = toClientProject({
        ...config,
        githubUrl: `https://github.com/${config.repoOwner ?? "duketopceo"}/${config.repoName}`,
      });
      const payload = JSON.stringify(client);
      const repoUrl = `https://github.com/${config.repoOwner ?? "duketopceo"}/${config.repoName}`;

      expect(client.repoName, slug).toBe("");
      expect(client.repoOwner, slug).toBeUndefined();
      expect(client.githubUrl, slug).toBeNull();
      expect(payload, slug).not.toContain(`"repoName":"${config.repoName}"`);
      expect(payload, slug).not.toContain(repoUrl);
    }
  });

  it("has no runtime SHOWCASE.md fetch path", async () => {
    const github = await vi.importActual<Record<string, unknown>>("@/lib/github");
    expect("fetchShowcaseMd" in github).toBe(false);
  });
});