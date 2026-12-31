import type { ReactNode } from "react";
import type { ProjectConfig } from "@/lib/types";

interface GlanceRow {
  label: string;
  content: ReactNode;
}

/**
 * At-a-glance rows for a dossier. Flagship case studies already carry a
 * problem/approach/result narrative, so the glance repeats those source fields
 * as a summary above the condensed case-study detail. Every other entry falls
 * back to its curated description, preserving the old "What it is" copy
 * without inventing a new claim.
 */
export function dossierGlanceRows(
  project: Pick<ProjectConfig, "caseStudy" | "description">,
): GlanceRow[] {
  if (project.caseStudy) {
    return [
      { label: "Problem", content: project.caseStudy.problem },
      { label: "Approach", content: project.caseStudy.approach },
      { label: "Result", content: project.caseStudy.result },
    ];
  }
  if (project.description) {
    return [{ label: "What it is", content: project.description }];
  }
  return [];
}

export function DossierGlance({
  project,
}: {
  project: Pick<ProjectConfig, "caseStudy" | "description">;
}) {
  const rows = dossierGlanceRows(project);
  if (rows.length === 0) return null;

  return (
    <dl className="dossier-glance space-y-4">
      {rows.map((row) => (
        <div key={row.label} className="dossier-glance__row">
          <dt className="dossier-section__label">{row.label}</dt>
          <dd className="cosmic-readable m-0">{row.content}</dd>
        </div>
      ))}
    </dl>
  );
}