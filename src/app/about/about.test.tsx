import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { NowSection } from "@/components/about/NowSection";
import { listedProjects } from "@/lib/catalog";

type Pr = {
  repo: string;
  number: number;
  title: string;
  url: string;
  date: string;
};

type UpstreamFixture = {
  merged: Pr[];
  open: Pr[];
  closed: Pr[];
  fetchedAt: string;
};

const upstream = vi.hoisted(() => ({
  data: null as UpstreamFixture | null,
}));

vi.mock("@/lib/upstream", () => ({
  getUpstreamContributions: async () => upstream.data,
}));

const mergedPr: Pr = {
  repo: "example/project",
  number: 42,
  title: "Fix a reproducible parser failure",
  url: "https://github.com/example/project/pull/42",
  date: "2026-12-01T00:00:00.000Z",
};

const openPr: Pr = {
  repo: "example/project",
  number: 43,
  title: "Add a regression fixture",
  url: "https://github.com/example/project/pull/43",
  date: "2026-12-02T00:00:00.000Z",
};

const closedPr: Pr = {
  repo: "example/other",
  number: 7,
  title: "Superseded parser experiment",
  url: "https://github.com/example/other/pull/7",
  date: "2026-11-20T00:00:00.000Z",
};

async function about(): Promise<string> {
  const { default: Page } = await import("@/app/about/page");
  return renderToStaticMarkup(await Page());
}

describe("U9 /about", () => {
  it("renders a direct introduction and evidence-linked principles", async () => {
    upstream.data = null;
    const html = await about();

    expect(html).toContain("I build evals, retrieval and agent runtimes");
    expect(html).toContain("Bartlett Roofing");
    expect(html).toContain("personal engineering");
    expect(html).toContain('href="/projects/orchestral#evidence"');
    expect(html).toContain('href="/projects/argus#evidence"');
    expect(html).toContain("Mechanical verdict");
    expect(html).toContain("Reproduce-before-block");
    expect(html).toContain("Heal-on-drift");
  });

  it("preserves anchors and removes the Spotify and activity-first narrative", async () => {
    upstream.data = null;
    const html = await about();

    for (const id of ["now", "now-heading", "now-prs", "contributions", "contributions-heading"]) {
      expect(html).toContain(`id="${id}"`);
    }
    expect(html.toLowerCase()).not.toContain("spotify");
    expect(html.toLowerCase()).not.toContain("listening to");
    expect(html).toContain("Open pull requests");
  });

  it("uses ContactClose and keeps the Show destination", async () => {
    upstream.data = null;
    const html = await about();

    expect(html).toContain("ds-contact-close");
    expect(html).not.toContain("ds-transmission-close");
    expect(html).toContain("The Show");
    expect(html).toContain('href="/projects"');
    expect(html).toContain('href="/resume"');
    expect(html).toContain('href="/hire"');
    expect(html).toContain('href="/hire#contact"');
  });

  it("keeps complete contribution states inside the disclosure", async () => {
    upstream.data = {
      merged: [mergedPr],
      open: [openPr],
      closed: [closedPr],
      fetchedAt: "2026-12-29T00:00:00.000Z",
    };
    const html = await about();

    expect(html).toContain("Selected merged contributions");
    expect(html).toContain("All contribution tables");
    expect(html).toContain("Merged (1)");
    expect(html).toContain("Open (1)");
    expect(html).toContain("Closed without merge (1)");
    expect(html).toContain("Other contributions");
    expect(html).toContain(mergedPr.url);
    expect(html).toContain(openPr.url);
    expect(html).toContain(closedPr.url);
  });

  it("keeps the unavailable contribution state truthful inside the disclosure", async () => {
    upstream.data = null;
    const html = await about();

    expect(html).toContain("Pull request data is unavailable right now");
    expect(html).not.toContain("0 merged");
  });

  it("renders exactly three ranked public Now rows and no private rows", () => {
    const html = renderToStaticMarkup(<NowSection />);
    const rows = html.match(/class="ds-project-row"/g) ?? [];
    const ranks = html.match(/class="ds-project-row__rank"/g) ?? [];

    expect(rows).toHaveLength(3);
    expect(ranks).toHaveLength(3);
    expect(html).toContain(">01</span>");
    expect(html).toContain(">02</span>");
    expect(html).toContain(">03</span>");
    expect(html).not.toContain('data-private="true"');
    expect(html).toContain('id="now-prs"');

    const privateNames = listedProjects()
      .filter((project) => project.private)
      .map((project) => project.displayName);
    for (const name of privateNames) {
      expect(html).not.toContain(name);
    }
  });
});
