// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { listedProjects } from "@/lib/catalog";
import type { EnrichedProject } from "@/lib/types";
import { DossierBody } from "./DossierBody";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const base = listedProjects().find((p) => p.slug === "orchestral")!;
const project: EnrichedProject = {
  ...base,
  repo: null,
  lastUpdated: "2026-12-01T00:00:00Z",
  language: "TypeScript",
  languages: [],
  stars: 0,
  forks: 0,
  openIssuesCount: 0,
  ciStatus: null,
  githubUrl: "https://github.com/duketopceo/orchestral",
};

function renderBody(overrides: Partial<EnrichedProject> = {}) {
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);
  act(() => {
    root.render(
      <DossierBody
        project={{ ...project, ...overrides }}
        accentColor="#ffffff"
        readme="<p>README-BODY-SENTINEL</p>"
        hasShowcase={false}
        relatedProjects={[]}
      />,
    );
  });
  return { container, root };
}

describe("Dossier documentation disclosure", () => {
  let container: HTMLDivElement;
  let root: Root;

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
  });

  it("is closed initially and opens through its native summary", () => {
    ({ container, root } = renderBody());
    const details = container.querySelector("details")!;
    const summary = details.querySelector("summary")!;

    expect(summary.textContent).toBe("Read documentation");
    expect(details.open).toBe(false);
    expect(details.textContent).toContain("README-BODY-SENTINEL");

    act(() => summary.click());
    expect(details.open).toBe(true);
  });

  it("offers the canonical public source action", () => {
    ({ container, root } = renderBody());
    const source = container.querySelector('a[href="https://github.com/duketopceo/orchestral"]');
    expect(source?.textContent).toBe("View source on GitHub");
  });

  it("does not render docs or source actions for private payloads", () => {
    ({ container, root } = renderBody({
      private: true,
      repoName: "Kate",
      repoOwner: "duketopceo",
      githubUrl: "https://github.com/duketopceo/Kate",
    }));

    expect(container.textContent).not.toContain("README-BODY-SENTINEL");
    expect(container.textContent).not.toContain("Read documentation");
    expect(container.innerHTML).not.toContain("https://github.com/duketopceo/Kate");
  });

  it("condenses case-study detail when the at-a-glance renders DossierGlance", () => {
    ({ container, root } = renderBody());
    const headings = Array.from(
      container.querySelectorAll("h2, h3"),
    ).map((heading) => heading.textContent);

    expect(headings).toContain("One hard decision");
    expect(headings).not.toContain("Result");
    expect(headings).not.toContain("Problem");
    expect(headings).not.toContain("Approach");
    expect(container.textContent).not.toContain(project.caseStudy!.problem);
    expect(container.textContent).not.toContain(project.caseStudy!.approach);
    expect(container.textContent).not.toContain(project.caseStudy!.result);
    expect(container.textContent).toContain(project.caseStudy!.decision);

    const condensed = container.querySelector("#case-study")!;
    expect(condensed.querySelector('a[href="#evidence"]')).toBeNull();
    for (const record of project.measured ?? []) {
      expect(condensed.textContent).not.toContain(record.value);
    }
  });

  it("keeps the full case study when the at-a-glance shows only the description", () => {
    const caseStudy = project.caseStudy!;
    ({ container, root } = renderBody({
      slug: "bartlett-permits",
      caseStudy,
      measured: project.measured,
    }));
    const headings = Array.from(
      container.querySelectorAll("h2, h3"),
    ).map((heading) => heading.textContent);

    expect(headings).toContain("Problem");
    expect(headings).toContain("Approach");
    expect(headings).toContain("One hard decision");
    expect(headings).toContain("Result");
    expect(container.textContent).toContain(caseStudy.problem);
    expect(container.textContent).toContain(caseStudy.approach);
    expect(container.textContent).toContain(caseStudy.result);

    const full = container.querySelector("#case-study")!;
    expect(full.querySelector('a[href="#evidence"]')?.textContent).toBe(
      "Sources and method",
    );
    for (const record of project.measured ?? []) {
      expect(full.textContent).toContain(record.value);
    }
  });
});