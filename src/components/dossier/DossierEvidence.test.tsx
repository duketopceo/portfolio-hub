import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { listedProjects } from "@/lib/catalog";
import { DossierEvidence } from "./DossierEvidence";

const item = {
  label: "Pass rate",
  value: "9 of 10",
  source: "orchestral run group positioning-2026-11-10",
  measuredOn: "2026-11-10",
  method: "Ten runs of one orchestrator and worker pairing.",
};

const secondItem = {
  label: "Cost per pass",
  value: "$0.0012",
  source: "orchestral run group positioning-2026-11-10",
  measuredOn: "2026-11-10",
  method: "Recorded group cost divided by passes.",
};

const bySlug = (slug: string) => listedProjects().find((p) => p.slug === slug)!;
const renderedText = (text: string) => text.replace(/'/g, "&#x27;");

describe("DossierEvidence", () => {
  it("renders every record in the shared EvidenceTable with method, source and date", () => {
    const html = renderToStaticMarkup(
      <DossierEvidence measured={[item, secondItem]} />,
    );

    expect(html).toContain('id="evidence"');
    expect(html).toContain('class="ds-evidence-table"');
    expect(html.match(/<dt class="ds-metric-row__label">/g)).toHaveLength(2);
    for (const record of [item, secondItem]) {
      expect(html).toContain(record.label);
      expect(html).toContain(record.value);
      expect(html).toContain(record.method);
      expect(html).toContain(record.source);
      expect(html).toContain(`<time dateTime="${record.measuredOn}">`);
    }
  });

  it("renders the measured records for Orchestral and Argus", () => {
    for (const slug of ["orchestral", "argus"]) {
      const project = bySlug(slug);
      const html = renderToStaticMarkup(
        <DossierEvidence measured={project.measured} />,
      );
      for (const record of project.measured ?? []) {
        expect(html, `${slug}: ${record.label}`).toContain(record.label);
        expect(html, `${slug}: ${record.label}`).toContain(record.value);
        expect(html, `${slug}: ${record.label}`).toContain(
          renderedText(record.method),
        );
        expect(html, `${slug}: ${record.label}`).toContain(record.source);
        expect(html, `${slug}: ${record.label}`).toContain(record.measuredOn);
      }
    }
  });

  it("renders no evidence section without measurements", () => {
    for (const measured of [undefined, []]) {
      const html = renderToStaticMarkup(<DossierEvidence measured={measured} />);
      expect(html).toBe("");
      expect(html).not.toContain('id="evidence"');
    }
  });
});