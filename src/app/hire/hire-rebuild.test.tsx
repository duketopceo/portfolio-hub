import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { featuredSlugs } from "@/lib/featured";
import { listedProjects } from "@/lib/catalog";

type Pr = {
  repo: string;
  number: number;
  title: string;
  url: string;
  date: string;
};

const upstream = vi.hoisted(() => ({
  data: null as null | {
    merged: Pr[];
    open: Pr[];
    closed: Pr[];
    fetchedAt: string;
  },
}));

vi.mock("@/lib/upstream", () => ({
  getUpstreamContributions: async () => upstream.data,
}));

vi.mock("@/components/hire/HireBackdrop", () => ({
  default: () => <div className="hire-backdrop" aria-hidden="true" />,
}));

async function hire(): Promise<string> {
  const { default: Page } = await import("@/app/hire/page");
  return renderToStaticMarkup(await Page());
}

function indexOf(html: string, fragment: string): number {
  const index = html.indexOf(fragment);
  expect(index).toBeGreaterThan(-1);
  return index;
}

describe("U9 /hire", () => {
  it("leads with email, then web résumé, then PDF", async () => {
    upstream.data = null;
    const html = await hire();

    const email = indexOf(html, 'href="mailto:hello@luke-the-duke.com"');
    const webResume = indexOf(html, 'href="/resume"');
    const pdf = indexOf(html, 'href="/resume.pdf"');
    const featured = indexOf(html, 'data-umami-section="Featured work"');

    expect(email).toBeLessThan(webResume);
    expect(webResume).toBeLessThan(pdf);
    expect(pdf).toBeLessThan(featured);
    expect(html).toContain('data-umami-event-source="hire"');
    expect(html).toContain('data-umami-event="resume-view"');
    expect(html).toContain('data-umami-event-format="pdf"');
  });

  it("renders four flagship rows but measured evidence only for Orchestral and Argus", async () => {
    upstream.data = null;
    const html = await hire();
    const featured = featuredSlugs();

    expect(featured).toHaveLength(4);
    for (const slug of featured) {
      expect(html).toContain(`href="/projects/${slug}"`);
      expect(html).toContain(`data-umami-event-slug="${slug}"`);
    }

    const measuredLabels = html.match(/Measured evidence/g) ?? [];
    expect(measuredLabels).toHaveLength(2);
    expect(html).toContain("14 of 16 runs (88%)");
    expect(html).toContain("$0.0012");
    expect(html).toContain("0 of 6");

    const projects = new Map(
      listedProjects().map((project) => [project.slug, project]),
    );
    const kurultai = projects.get("kurultai");
    const tallyline = projects.get("tallyline");
    expect(kurultai?.measured ?? []).toHaveLength(0);
    expect(tallyline?.measured ?? []).toHaveLength(0);
    expect(html).toContain(kurultai?.outcome);
    expect(html).toContain(tallyline?.outcome);
  });

  it("renders the three relevant experience entries", async () => {
    upstream.data = null;
    const html = await hire();

    expect(html).toContain("Bartlett Roofing");
    expect(html).toContain("LiveView Technologies (LVT)");
    expect(html).toContain("Vivint Smart Home");
    expect(html).toContain("Data Specialist");
  });

  it("renders selected contributions and a compact count summary", async () => {
    upstream.data = {
      merged: [
        {
          repo: "example/project",
          number: 1,
          title: "Merged upstream fix",
          url: "https://github.com/example/project/pull/1",
          date: "2026-12-01T00:00:00.000Z",
        },
      ],
      open: [
        {
          repo: "example/project",
          number: 2,
          title: "Open upstream fix",
          url: "https://github.com/example/project/pull/2",
          date: "2026-12-02T00:00:00.000Z",
        },
      ],
      closed: [],
      fetchedAt: "2026-12-29T00:00:00.000Z",
    };
    const html = await hire();

    expect(html).toContain("Selected merged contributions");
    expect(html).toContain("1 merged");
    expect(html).toContain("1 open");
    expect(html).toContain('href="/about#contributions"');
  });

  it("preserves the contact registry and uses ContactClose without a fake form", async () => {
    upstream.data = null;
    const html = await hire();

    expect(html).toContain('id="contact"');
    expect(html).toContain("linkedin.com/in/lukekimball2789");
    expect(html).toContain("ds-contact-close");
    expect(html).not.toContain("ds-transmission-close");
    expect(html).not.toContain("<form");
    expect(html).toContain("hire-backdrop");

    const privateNames = listedProjects()
      .filter((project) => project.private)
      .map((project) => project.displayName);
    for (const name of privateNames) {
      expect(html).not.toContain(name);
    }
  });
});
