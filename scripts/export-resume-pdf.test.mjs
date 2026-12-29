import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import {
  MAX_PAGES,
  buildHtml,
  loadResumeData,
  rankProjectsForResume,
} from "./export-resume-pdf.mjs";

let data;
let html;

beforeAll(async () => {
  data = await loadResumeData();
  data.projects = rankProjectsForResume(data.projects);
  html = buildHtml(data, { email: data.basics.email, phone: "" });
});

describe("resume PDF source", () => {
  it("keeps the public contact default and omits phone", () => {
    expect(html).toContain(`mailto:${data.basics.email}`);
    expect(html).not.toContain("tel:");
    expect(html).not.toContain("gmail.com");
  });

  it("uses the same ranked project order and canonical project links", () => {
    const positions = data.projects.map((p) => {
      const escapedName = p.name.replace(/&/g, "&amp;");
      const position = html.indexOf(escapedName);
      expect(position).toBeGreaterThan(-1);
      return position;
    });
    expect(positions).toEqual([...positions].sort((a, b) => a - b));

    for (const p of data.projects) {
      expect(html).toContain(`href="${p.url}"`);
    }
  });

  it("contains the selected public projects, experience, and education", () => {
    for (const p of data.projects) {
      expect(html).toContain(p.name.replace(/&/g, "&amp;"));
    }
    for (const w of data.work) {
      expect(html).toContain(w.company);
      for (const highlight of w.highlights) expect(html).toContain(highlight);
    }
    for (const e of data.education) expect(html).toContain(e.institution);
    for (const award of data.awards) expect(html).toContain(award.summary);
  });

  it("exposes the other resume formats and source-backed closing details", () => {
    const site = data.basics.url.replace(/\/$/, "");
    expect(html).toContain(`href="${site}/resume"`);
    expect(html).toContain(`href="${site}/resume.json"`);
    expect(html).toContain(`href="${site}/resume.md"`);
    expect(html).toContain("Awards");
    expect(html).toContain("Eagle Scout");
    expect(html).toContain(`Revised <time datetime="${data.resumeRevisionDate}">`);
  });

  it("keeps the generated public PDF within the page limit", () => {
    const pdf = readFileSync(
      new URL("../public/resume.pdf", import.meta.url),
    ).toString("latin1");
    const pages = (pdf.match(/\/Type\s*\/Page[^s]/g) ?? []).length;

    expect(pdf.startsWith("%PDF")).toBe(true);
    expect(pages).toBeGreaterThanOrEqual(1);
    expect(pages).toBeLessThanOrEqual(MAX_PAGES);
  });
});