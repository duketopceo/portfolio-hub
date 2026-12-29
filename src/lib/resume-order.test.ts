import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import {
  awards,
  basics,
  projects,
  resumeRevisionDate,
} from "@/data/resume";
import { projectConfigs } from "@/data/projects";
import { RANKING_PINS } from "@/data/ranking-pins";
import { GET as getJson } from "@/app/resume.json/route";
import { GET as getMarkdown } from "@/app/resume.md/route";
import ResumePage, { metadata as resumeMetadata } from "@/app/resume/page";
import { PRINT_TYPE_SCALE, TYPE_SCALE_ROLES } from "./type-scale";
import { rankedResumeProjects } from "./resume-order";
import { rankProjects } from "./ranking";

const ranked = rankProjects(projectConfigs);
const renderResume = () => renderToStaticMarkup(ResumePage());

describe("résumé follows the ranking", () => {
  it("every authored entry names only catalog slugs", () => {
    const slugs = new Set(projectConfigs.map((p) => p.slug));
    for (const p of projects) {
      expect(p.slugs.length).toBeGreaterThan(0);
      for (const s of p.slugs) expect(slugs.has(s)).toBe(true);
    }
  });

  it("every pinned project has an authored entry", () => {
    for (const pin of RANKING_PINS) {
      expect(projects.some((p) => p.slugs.includes(pin))).toBe(true);
    }
  });

  it("the first entry leads with ranking position 1", () => {
    expect(rankedResumeProjects()[0].slugs[0]).toBe(ranked[0].slug);
  });

  it("entries are sorted by the best rank among the projects they cover", () => {
    const pos = new Map(ranked.map((p, i) => [p.slug, i] as const));
    const best = rankedResumeProjects().map((p) =>
      Math.min(...p.slugs.map((s) => pos.get(s) ?? Infinity))
    );
    expect(best).toEqual([...best].sort((a, b) => a - b));
  });

  it("resume.json lists projects in ranking order", async () => {
    const body = await getJson().json();
    expect(body.projects.map((p: { name: string }) => p.name)).toEqual(
      rankedResumeProjects().map((p) => p.name)
    );
  });

  it("resume.md lists projects in ranking order", async () => {
    const md = await getMarkdown().text();
    const section = md.split("## Selected Projects")[1].split("## Experience")[0];
    const headings = [...section.matchAll(/^### (.+)$/gm)].map((m) => m[1]);
    expect(headings).toEqual(rankedResumeProjects().map((p) => p.name));
  });

  it("renders no OpenRouter evidence panel above the résumé body", () => {
    const html = renderToStaticMarkup(ResumePage());
    expect(html).not.toContain("OpenRouter demos");
    expect(html).not.toContain("Featured evidence");
    expect(html).not.toContain("<video");
    expect(html).not.toContain("Applied AI · OpenRouter-native");
    expect(html.indexOf("resume-doc__hero")).toBeGreaterThan(-1);
    expect(html.indexOf("Selected projects")).toBeGreaterThan(-1);
    const firstProject = rankedResumeProjects()[0].name.replace(/&/g, "&amp;");
    expect(html).toContain(firstProject);
  });
});

describe("résumé formats", () => {
  it("composes the document title without repeating Luke Kimball", () => {
    expect(resumeMetadata.title).toBe("Résumé");
    expect(
      "%s · Luke Kimball".replace("%s", String(resumeMetadata.title))
    ).toBe("Résumé · Luke Kimball");
  });

  it("renders the actions and sections in the intended order", () => {
    const html = renderResume();
    const sectionOrder = [
      "Profile",
      "Core capabilities",
      "Selected projects",
      "Experience",
      "Education",
      "Awards",
      "Also available:",
    ];
    const positions = sectionOrder.map((label) => html.indexOf(label));
    expect(positions.every((position) => position >= 0)).toBe(true);
    expect(positions).toEqual([...positions].sort((a, b) => a - b));

    expect(html).toContain('href="/resume.pdf"');
    expect(html).toContain('data-umami-event-format="pdf"');
    expect(html).toContain('href="/projects"');
    expect(html).toContain(`href="mailto:${basics.email}"`);
    expect(html).toContain(`Revised <time dateTime="${resumeRevisionDate}">`);
    for (const award of awards) expect(html).toContain(award.title);
  });

  it("keeps ranked project destinations aligned across HTML, JSON, and Markdown", async () => {
    const expected = rankedResumeProjects();
    const body = await getJson().json();
    const md = await getMarkdown().text();
    const html = renderResume();

    for (const p of expected) {
      const canonical = p.url ?? p.caseStudy;
      const jsonProject = body.projects.find(
        (candidate: { name: string }) => candidate.name === p.name
      );
      expect(jsonProject?.url).toBe(canonical);
      expect(md).toContain(`Link: ${canonical}`);
      expect(html).toContain(`href="${canonical}"`);
      if (p.caseStudy) expect(html).toContain(`href="${p.caseStudy}"`);
    }
  });

  it("uses public contact details only in every web format", async () => {
    const html = renderResume();
    const json = JSON.stringify(await getJson().json());
    const md = await getMarkdown().text();

    for (const format of [html, json, md]) {
      expect(format).toContain(basics.email);
      expect(format).not.toContain("gmail.com");
      expect(format).not.toContain("tel:");
    }
  });

  it("uses a legible eight-role print scale", () => {
    expect(TYPE_SCALE_ROLES).toHaveLength(8);
    expect(parseFloat(PRINT_TYPE_SCALE.base)).toBeGreaterThan(7.8);
    expect(parseFloat(PRINT_TYPE_SCALE.sm)).toBeGreaterThan(7.65);
    expect(parseFloat(PRINT_TYPE_SCALE.hero)).toBeGreaterThanOrEqual(18);
  });
});
