import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { listedProjects } from "@/lib/catalog";
import type { EnrichedProject } from "@/lib/types";
import ProjectCard from "./ProjectCard";

function enrich(slug: string): EnrichedProject {
  const cfg = listedProjects().find((p) => p.slug === slug)!;
  return {
    ...cfg,
    repo: null,
    lastUpdated: "2026-10-01T00:00:00Z",
    language: null,
    languages: [],
    stars: 0,
    forks: 0,
    openIssuesCount: 0,
    ciStatus: null,
    githubUrl: cfg.private ? null : `https://github.com/duketopceo/${cfg.repoName}`,
  };
}

describe("ProjectCard, one card for every list", () => {
  it("flagship Orchestral shows outcome, both measured values, method link and code link", () => {
    const html = renderToStaticMarkup(<ProjectCard project={enrich("orchestral")} variant="flagship" rank={1} />);
    expect(html).toContain('data-variant="flagship"');
    expect(html).toContain("14 of 16 runs (88%)");
    expect(html).toContain("$0.0012");
    expect(html).toContain('href="/projects/orchestral#evidence"');
    expect(html).toContain('href="https://github.com/duketopceo/orchestral"');
    const outcome = html.indexOf("lead-card__outcome");
    expect(outcome).toBeGreaterThan(-1);
    expect(html.indexOf("lead-card__proof")).toBeGreaterThan(outcome);
  });

  it("a project with no measured entries renders no metric list", () => {
    const p = { ...enrich("dayflow-linux"), measured: undefined };
    const html = renderToStaticMarkup(<ProjectCard project={p} />);
    expect(html).not.toContain("lead-card__metrics");
    expect(html).not.toContain("Sources and method");
  });

  it("a project with no live URL renders no Live link", () => {
    const p = { ...enrich("orchestral"), liveUrl: undefined, demoUrl: undefined, deployments: undefined };
    const html = renderToStaticMarkup(<ProjectCard project={p} />);
    expect(html).not.toContain("Live ↗");
  });

  it("archive cards carry no rank and no internal registry code", () => {
    for (const p of listedProjects().slice(0, 12)) {
      const html = renderToStaticMarkup(<ProjectCard project={enrich(p.slug)} />);
      expect(html).toContain('data-variant="archive"');
      expect(html).not.toMatch(/CI-\d+/);
      expect(html).not.toContain("lead-card__rank");
    }
  });

  it("a private project never links to GitHub", () => {
    const priv = listedProjects().find((p) => p.private)!;
    const html = renderToStaticMarkup(<ProjectCard project={enrich(priv.slug)} />);
    expect(html).not.toContain("github.com/duketopceo");
  });
});
