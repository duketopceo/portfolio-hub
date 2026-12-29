import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import sitemap from "@/app/sitemap";
import { listedProjects } from "@/lib/catalog";
import { getEnrichedProjects } from "@/lib/github";
import type { EnrichedProject, ProjectConfig } from "@/lib/types";
import ProjectSpherePage from "./page";

vi.mock("@/lib/github", () => ({
  getEnrichedProjects: vi.fn(),
}));

function enrich(project: ProjectConfig): EnrichedProject {
  return {
    ...project,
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
}

const listed = listedProjects();
const runtimePrivateSlug = listed.find((project) => !project.private)?.slug;
let enriched: EnrichedProject[] = [];

beforeEach(() => {
  // Simulate GitHub discovering that a catalog-public repo is private. Work's
  // public scope must follow the enriched filter, not a frozen catalog count.
  enriched = listed.map((project) =>
    enrich(
      project.slug === runtimePrivateSlug
        ? { ...project, private: true }
        : project
    )
  );
  vi.mocked(getEnrichedProjects).mockResolvedValue(enriched);
});

describe("ProjectSpherePage", () => {
  it("derives sphere and Work scope counts from their actual populations", async () => {
    const publicCount = enriched.filter((project) => !project.private).length;
    const html = renderToStaticMarkup(await ProjectSpherePage());

    expect(html).toContain(
      `Sphere scope: ${listed.length} listed projects`
    );
    expect(html).toContain(
      `Work scope: ${publicCount} public projects`
    );
    expect(html).toContain(
      "The sphere includes private-source case studies; Work lists public projects only."
    );
  });

  it("keeps the sphere route in the sitemap", () => {
    expect(sitemap().map((entry) => entry.url)).toContain(
      "https://luke-the-duke.com/projects/sphere"
    );
  });
});
