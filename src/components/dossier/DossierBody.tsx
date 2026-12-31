import type { ReactNode } from "react";
import Link from "next/link";
import DOMPurify from "isomorphic-dompurify";
import type { EnrichedProject } from "@/lib/types";
import { getDeploymentsBySlug, isProjectLive } from "@/lib/deployments";
import { publicGithubUrl } from "@/lib/github-public-url";
import { isShowcaseEligible } from "@/lib/showcase";
import { formatDate } from "@/lib/utils";
import { CheckIcon } from "@/components/Icons";
import { EvidencePanel, StatusMark, SurveyPlate } from "@/components/design";
import { DossierSection } from "./DossierSection";
import docsStyles from "./DossierDocs.module.css";
import { DossierServicesTable } from "./DossierServicesTable";
import { DossierBackendSection } from "./DossierBackendSection";
import { ShowcaseCard } from "./ShowcaseCard";
import { CaseStudy } from "./CaseStudy";

interface DossierBodyProps {
  project: EnrichedProject;
  accentColor: string;
  readme: string | null;
  /** `project.private && project.showcase` — the hand-written card replaces the survey plate. */
  hasShowcase: boolean;
  relatedProjects: EnrichedProject[];
  /** Media gallery slot; omitted when the catalog has no media. */
  media?: ReactNode;
  /** Demo slot; omitted when there is no demo anchor. */
  demo?: ReactNode;
  /** Public activity slot; the section self-hides for private/empty payloads. */
  activity?: ReactNode;
}

/**
 * Main dossier body: public sections, the hand-written showcase card (private
 * entries with `showcase`), or the restricted survey plate (private without).
 */
export function DossierBody({
  project,
  accentColor,
  readme,
  hasShowcase,
  relatedProjects,
  media,
  demo,
  activity,
}: DossierBodyProps) {
  const slug = project.slug;
  const hasImplementation =
    Boolean(project.architecture) || project.techStack.length > 0;
  const hasProductionServices = getDeploymentsBySlug(slug).length > 0;
  const hasAside =
    (!project.private && Boolean(project.lastUpdated)) ||
    relatedProjects.length > 0;
  const sourceUrl = publicGithubUrl(
    project.private === true,
    project.repoName,
    project.repoOwner,
  );

  const showcase = hasShowcase && project.showcase ? project.showcase : null;

  return (
    <div
      className={
        showcase
          ? "cosmic-page dossier-page__two-col dossier-page__two-col--showcase"
          : "cosmic-page dossier-page__two-col"
      }
    >
      <div className="dossier-page__main-stack">
        <CaseStudy
          project={project}
          variant={isShowcaseEligible(slug) ? "condensed" : "full"}
        />

        {media}

        {demo}

        {hasImplementation && (
          <DossierSection
            title="Implementation"
            id={`dossier-backend-${slug}`}
            surface="glass"
          >
            <DossierBackendSection
              project={project}
              accentColor={accentColor}
            />
          </DossierSection>
        )}

        {hasProductionServices && (
          <DossierSection
            title="Production services"
            id={`dossier-services-${slug}`}
            surface="glass"
          >
            <DossierServicesTable slug={slug} />
          </DossierSection>
        )}

        {activity}

        {project.finishLine && (
          <DossierSection
            title="Finish line"
            id={`dossier-finish-${slug}`}
            surface="glass"
          >
            <p className="cosmic-readable">{project.finishLine}</p>
          </DossierSection>
        )}

        {project.private && !hasShowcase && (
          <SurveyPlate
            className="dossier-page__private"
            metadata={["Restricted survey", "Private source"]}
          >
            <div className="dossier-classified-banner">
              <StatusMark tone="restricted">Restricted</StatusMark>
              <span>Classified survey file · private source</span>
            </div>
            <EvidencePanel
              eyebrow="Curated evidence"
              title="Publish-safe project record"
              trackAs="project-record"
              description="Approved context, ownership, architecture, decisions, and outcomes without exposing private source."
            >
              {project.businessContext && (
                <div className="dossier-section">
                  <div className="dossier-section__label">Business Context</div>
                  <p className="dossier-section__body">
                    {project.businessContext}
                  </p>
                </div>
              )}

              {project.scopeAndScale && (
                <div className="dossier-section">
                  <div className="dossier-section__label">Scope &amp; Scale</div>
                  <p className="dossier-section__body">
                    {project.scopeAndScale}
                  </p>
                </div>
              )}

              {project.engineeringDecisions &&
                project.engineeringDecisions.length > 0 && (
                  <div className="dossier-section">
                    <div className="dossier-section__label">
                      Engineering Decisions
                    </div>
                    {project.engineeringDecisions.map((d, i) => (
                      <p key={i} className="dossier-section__body">
                        {d}
                      </p>
                    ))}
                  </div>
                )}
            </EvidencePanel>
          </SurveyPlate>
        )}

        {project.highlights && project.highlights.length > 0 && (
          <DossierSection
            title="Key features"
            id={`dossier-features-${slug}`}
            surface="glass"
          >
            <ul className="ds-feature-list">
              {project.highlights.map((h, i) => (
                <li key={i} className="ds-feature-list__row">
                  <span
                    className="mt-0.5 flex-shrink-0"
                    style={{ color: accentColor }}
                  >
                    <CheckIcon className="w-3.5 h-3.5" />
                  </span>
                  <span className="ds-feature-list__text">{h}</span>
                </li>
              ))}
            </ul>
          </DossierSection>
        )}

        {!project.private && readme && (
          <DossierSection
            title="Documentation"
            id={`dossier-readme-${slug}`}
            surface="glass"
          >
            {sourceUrl && (
              <p className={docsStyles.source}>
                <a href={sourceUrl} target="_blank" rel="noopener noreferrer">
                  View source on GitHub
                </a>
              </p>
            )}
            <details className={docsStyles.docs}>
              <summary className={docsStyles.summary}>
                Read documentation
              </summary>
              <div
                className="prose-readme"
                dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(readme) }}
              />
            </details>
          </DossierSection>
        )}
      </div>

      {hasAside && (
        <aside className="dossier-page__aside">
          <div className="dossier-page__aside-inner ds-stack">
            {!project.private && project.lastUpdated && (
              <div className="ds-plate ds-plate__body">
                <h2 className="detail-section-label">Last activity</h2>
                <p className="detail-meta-value">
                  {formatDate(project.lastUpdated)}
                </p>
              </div>
            )}

            {relatedProjects.length > 0 && (
              <div className="ds-plate ds-plate__body">
                <h2 className="detail-section-label">Related projects</h2>
                <div className="space-y-1.5">
                  {relatedProjects.map((rp) => (
                    <Link
                      key={rp.slug}
                      href={`/projects/${rp.slug}`}
                      className="dossier-related-link"
                    >
                      <span
                        className="w-1.5 h-1.5 rounded-full flex-shrink-0"
                        style={{ background: accentColor }}
                      />
                      <span>{rp.displayName}</span>
                      {isProjectLive(rp) && (
                        <span className="dossier-related-link__live">live</span>
                      )}
                    </Link>
                  ))}
                </div>
              </div>
            )}
          </div>
        </aside>
      )}

      {showcase && <ShowcaseCard showcase={showcase} />}
    </div>
  );
}
