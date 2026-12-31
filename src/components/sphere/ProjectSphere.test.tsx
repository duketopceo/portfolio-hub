import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { CAPABILITY_IDS, capabilityMeta } from "@/data/capability-meta";
import { projectConfigs } from "@/data/projects";
import { rankProjects } from "@/lib/ranking";
import { toSphereProjects } from "@/lib/sphere-projects";
import ProjectSphere from "./ProjectSphere";

const projects = toSphereProjects(rankProjects(projectConfigs));

describe("ProjectSphere markup", () => {
  it("links every project's dot and list entry to its dossier", () => {
    for (const variant of ["full", "compact"] as const) {
      const html = renderToStaticMarkup(<ProjectSphere projects={projects} variant={variant} />);
      for (const p of projects) {
        const links = html.split(`href="/projects/${p.slug}"`).length - 1;
        expect(links, `${variant} ${p.slug}`).toBe(2);
        expect(html).toContain(`aria-label="${p.name.replace(/&/g, "&amp;")}, ${capabilityMeta[p.capability].label.replace(/&/g, "&amp;")}"`);
      }
    }
  });

  it("renders the legend with counts", () => {
    const html = renderToStaticMarkup(<ProjectSphere projects={projects} />);
    for (const id of CAPABILITY_IDS) {
      expect(html).toContain(capabilityMeta[id].label.replace(/&/g, "&amp;"));
    }
    expect(html.match(/project-sphere__legend-item/g)).toHaveLength(CAPABILITY_IDS.length);
  });

  it("shows the list as a disclosure on the full variant and hides it on the compact one", () => {
    expect(renderToStaticMarkup(<ProjectSphere projects={projects} />)).toContain("<details");
    const compact = renderToStaticMarkup(<ProjectSphere projects={projects} variant="compact" />);
    expect(compact).not.toContain("<details");
    expect(compact).toContain('class="sr-only"');
  });

  it("draws plain SVG: no canvas", () => {
    const html = renderToStaticMarkup(<ProjectSphere projects={projects} />);
    expect(html).toContain("<svg");
    expect(html).not.toContain("<canvas");
  });

  it("carries only publish-safe selected-project fields", () => {
    expect(Object.keys(projects[0]).sort()).toEqual([
      "actions",
      "capability",
      "lead",
      "name",
      "outcome",
      "rank",
      "slug",
    ]);
  });
});

describe("toSphereProjects", () => {
  const base = {
    slug: "public-case",
    displayName: "Public case",
    capability: "evals-routing",
    outcome: "A publish-safe outcome",
    tagline: "A publish-safe tagline",
    private: false,
    repoName: "public-repo",
    repoOwner: "public-owner",
    siteOnly: false,
    liveUrl: "https://example.com/demo",
  };

  it("builds local, source, and live actions for public projects", () => {
    const [project] = toSphereProjects([base]);
    expect(project).toMatchObject({
      slug: "public-case",
      name: "Public case",
      capability: "evals-routing",
      outcome: "A publish-safe outcome",
      rank: 0,
      lead: true,
    });
    expect(project.actions).toEqual([
      { kind: "dossier", label: "Open case study", href: "/projects/public-case" },
      {
        kind: "source",
        label: "View source",
        href: "https://github.com/public-owner/public-repo",
      },
      {
        kind: "live",
        label: "Open production",
        href: "https://example.com/demo",
      },
    ]);
  });

  it("keeps private repository identifiers and external actions out of the client DTO", () => {
    const [project] = toSphereProjects([
      {
        ...base,
        slug: "private-case",
        displayName: "Private case",
        outcome: "An approved private outcome",
        private: true,
        repoName: "secret-repo-name",
        repoOwner: "secret-owner",
        liveUrl: "https://private.example.com",
      },
    ]);
    expect(project.outcome).toBe("An approved private outcome");
    expect(project.actions).toEqual([
      {
        kind: "dossier",
        label: "Open case study",
        href: "/projects/private-case",
      },
    ]);
    const serialized = JSON.stringify(project);
    expect(serialized).not.toContain("secret-repo-name");
    expect(serialized).not.toContain("secret-owner");
    expect(serialized).not.toContain("private.example.com");
    expect(serialized).not.toContain('"private"');
    expect(serialized).not.toContain('"repoName"');
  });

  it("omits source actions for site-only projects", () => {
    const [project] = toSphereProjects([
      { ...base, siteOnly: true, liveUrl: undefined },
    ]);
    expect(project.actions).toEqual([
      { kind: "dossier", label: "Open case study", href: "/projects/public-case" },
    ]);
  });

  it("falls back to the publish-safe tagline when no outcome is curated", () => {
    const [project] = toSphereProjects([{ ...base, outcome: undefined }]);
    expect(project.outcome).toBe("A publish-safe tagline");
  });
});
