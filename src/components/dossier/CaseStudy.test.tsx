import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { listedProjects } from "@/lib/catalog";
import { RANKING_PINS } from "@/data/ranking-pins";
import { catalogEntrySchema } from "@/data/catalog/schema";
import orchestralEntry from "@/data/catalog/orchestral.json";
import { CaseStudy } from "./CaseStudy";

const bySlug = (slug: string) => listedProjects().find((p) => p.slug === slug)!;
const numbers = (s: string) => s.match(/\d+(?:[.,]\d+)*/g) ?? [];

describe("case study (plan U7)", () => {
  it("every flagship has a case study", () => {
    for (const slug of RANKING_PINS) expect(bySlug(slug).caseStudy, slug).toBeDefined();
  });

  it("renders Problem, Approach, One hard decision, Result in that order", () => {
    const html = renderToStaticMarkup(<CaseStudy project={bySlug("orchestral")} />);
    const at = ["Problem", "Approach", "One hard decision", "Result"].map((h) => html.indexOf(`>${h}</`));
    expect(at.every((n) => n > -1)).toBe(true);
    expect(at.every((n, i, a) => i === 0 || n > a[i - 1])).toBe(true);
  });

  it("result carries only numbers that a measured entry already records", () => {
    for (const slug of RANKING_PINS) {
      const p = bySlug(slug);
      const recorded = new Set((p.measured ?? []).flatMap((m) => [...numbers(m.label), ...numbers(m.value)]));
      for (const n of numbers(p.caseStudy!.result)) expect(recorded.has(n), `${slug}: ${n}`).toBe(true);
    }
  });

  it("result lists the measured values with a link to the method", () => {
    const html = renderToStaticMarkup(<CaseStudy project={bySlug("orchestral")} />);
    expect(html).toContain("14 of 16 runs (88%)");
    expect(html).toContain('href="#evidence"');
  });

  it("renders nothing for a project without a case study", () => {
    const p = { ...bySlug("orchestral"), caseStudy: undefined };
    expect(renderToStaticMarkup(<CaseStudy project={p} />)).toBe("");
  });

  it("the schema rejects a case study with an empty problem", () => {
    const entry = structuredClone(orchestralEntry) as { curated: { caseStudy: { problem: string } } };
    entry.curated.caseStudy.problem = "";
    expect(catalogEntrySchema.safeParse(entry).success).toBe(false);
  });
});
