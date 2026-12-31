import type { ProjectConfig } from "@/lib/types";
import { DossierSection } from "./DossierSection";

type CaseStudyProps = {
  project: Pick<ProjectConfig, "slug" | "caseStudy" | "measured">;
  /**
   * `full` is the standalone case-study contract. `condensed` is for dossier
   * pages whose at-a-glance already renders Problem/Approach/Result and whose
   * measured values render in DossierEvidence; it keeps only the decision.
   */
  variant?: "full" | "condensed";
};

/**
 * The flagship case study (plan 2026-12-16 U7): Problem, Approach, One hard
 * decision, Result. Result repeats only recorded `measured` values and links
 * to the Measured proof section for source and method (R14).
 */
export function CaseStudy({ project, variant = "full" }: CaseStudyProps) {
  const cs = project.caseStudy;
  if (!cs) return null;
  const measured = project.measured ?? [];
  const id = (part: string) => `case-${part}-${project.slug}`;
  const measuredResult = measured.length > 0 && (
    <>
      <dl className="lead-card__metrics case-study__metrics">
        {measured.map((m) => (
          <div key={m.label} className="lead-card__metric">
            <dt>{m.label}</dt>
            <dd>{m.value}</dd>
          </div>
        ))}
      </dl>
      <a href="#evidence" className="lead-card__link">
        Sources and method
      </a>
    </>
  );

  if (variant === "condensed") {
    return (
      <div className="case-study" id="case-study">
        <DossierSection title="One hard decision" id={id("decision")}>
          <p className="cosmic-readable">{cs.decision}</p>
        </DossierSection>
      </div>
    );
  }

  return (
    <div className="case-study" id="case-study">
      <DossierSection title="Problem" id={id("problem")}>
        <p className="cosmic-readable">{cs.problem}</p>
      </DossierSection>
      <DossierSection title="Approach" id={id("approach")}>
        <p className="cosmic-readable">{cs.approach}</p>
      </DossierSection>
      <DossierSection title="One hard decision" id={id("decision")}>
        <p className="cosmic-readable">{cs.decision}</p>
      </DossierSection>
      <DossierSection title="Result" id={id("result")}>
        <p className="cosmic-readable">{cs.result}</p>
        {measuredResult}
      </DossierSection>
    </div>
  );
}
