import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { listedProjects } from "@/lib/catalog";
import { DossierGlance, dossierGlanceRows } from "./DossierGlance";

const bySlug = (slug: string) => listedProjects().find((p) => p.slug === slug)!;
const renderedText = (text: string) => text.replace(/'/g, "&#x27;");

describe("DossierGlance", () => {
  it("summarizes a case study with its problem, approach and result", () => {
    const project = bySlug("orchestral");
    const html = renderToStaticMarkup(<DossierGlance project={project} />);
    const labels = ["Problem", "Approach", "Result"].map((label) =>
      html.indexOf(`>${label}<`),
    );

    expect(labels.every((at) => at > -1)).toBe(true);
    expect(labels).toEqual([...labels].sort((a, b) => a - b));
    expect(html).toContain(renderedText(project.caseStudy!.problem));
    expect(html).toContain(renderedText(project.caseStudy!.approach));
    expect(html).toContain(renderedText(project.caseStudy!.result));
  });

  it("keeps the existing description as the non-case-study summary", () => {
    const project = bySlug("dixi");
    const rows = dossierGlanceRows(project);

    expect(rows).toEqual([{ label: "What it is", content: project.description }]);
    expect(renderToStaticMarkup(<DossierGlance project={project} />)).toContain(
      project.description,
    );
  });

  it("renders no empty summary", () => {
    const project = { ...bySlug("dixi"), description: "" };
    expect(renderToStaticMarkup(<DossierGlance project={project} />)).toBe("");
  });
});