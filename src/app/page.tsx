import Link from "next/link";
import { getEnrichedProjects } from "@/lib/github";
import { leadProjects, rankProjects } from "@/lib/ranking";
import { getSignalActivity } from "@/lib/github-activity";
import { buildSignalSummary } from "@/lib/signal-summary";
import CapabilityOrbit from "@/components/capability-orbit/CapabilityOrbit";
import { buildCapabilityOrbit } from "@/lib/capability-orbit";
import { basics, coreStack } from "@/data/resume";
import { GITHUB_URL } from "@/data/site-nav";
import {
  capabilityMeta,
  type CapabilityId,
} from "@/data/capability-meta";
import {
  ActionRow,
  ActivityLedger,
  ContactClose,
  EvidenceTable,
  PageShell,
  ProjectRow,
  SectionHeading,
} from "@/components/design";

export const revalidate = 3600;

const HOME_CAPABILITIES: ReadonlyArray<{
  id: CapabilityId;
  projectSlugs: readonly string[];
}> = [
  { id: "evals-routing", projectSlugs: ["orchestral", "argus"] },
  { id: "retrieval-memory", projectSlugs: ["kurultai"] },
  { id: "agents-computer-use", projectSlugs: ["open-computer"] },
];

export default async function Home() {
  const [all, activity] = await Promise.all([
    getEnrichedProjects(),
    getSignalActivity(),
  ]);
  const signal = buildSignalSummary(
    activity.payloads,
    {
      fetchedAt: activity.fetchedAt,
      source: activity.source,
      publicSlugs: activity.publicSlugs,
      totalProjects: activity.totalProjects,
    },
    activity.contributions
  );
  const ranked = rankProjects(all);
  const flagships = leadProjects(ranked);
  const publicCount = all.filter((p) => !p.private).length;
  // Strict publish-safe DTO; the builder defaults to ranked listed projects.
  const capabilityOrbit = buildCapabilityOrbit();
  const measuredProjects = ranked.filter(
    (project) => (project.measured ?? []).length > 0
  );
  const capabilityRows = HOME_CAPABILITIES.map((capability) => ({
    ...capability,
    projects: capability.projectSlugs.flatMap((slug) => {
      const project = all.find((candidate) => candidate.slug === slug);
      return project ? [project] : [];
    }),
  }));
  const { city, region } = basics.location;

  return (
    <div className="home">
      {/* 1 — top: masthead, then the full-width capability orbit */}
      <section className="home-hero" aria-labelledby="home-title">
        <div className="home-hero__masthead">
          <div className="home-hero__identity">
            <p className="home-hero__role">
              Applied AI engineer · {city}, {region} · Open to remote
            </p>
            <h1 id="home-title" className="home-hero__name">
              Luke Kimball
            </h1>
          </div>
          <div className="home-hero__summary">
            <p className="home-hero__lede">
              I build evals, retrieval, and agent runtimes in{" "}
              {coreStack.join(", ")}, and I measure them on cost and quality.
            </p>
            <ActionRow className="home-hero__actions">
              <Link
                href="/resume"
                className="detail-cta"
                data-umami-event="home-cta"
                data-umami-event-target="resume"
              >
                Résumé →
              </Link>
              <a
                href={`mailto:${basics.email}`}
                className="detail-cta detail-cta--secondary"
                data-umami-event="contact-email"
                data-umami-event-source="home"
              >
                Email
              </a>
              <a
                href={GITHUB_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="detail-cta detail-cta--secondary"
                data-umami-event="home-cta"
                data-umami-event-target="github"
              >
                GitHub ↗
              </a>
            </ActionRow>
          </div>
        </div>
        <div className="home-hero__orbit">
          <CapabilityOrbit data={capabilityOrbit} />
        </div>
      </section>

      <PageShell className="home-flow" measure="wide">
        {/* 2 — the four pinned projects, then the way into everything else */}
        <section className="home-work" aria-labelledby="home-work-heading">
          <SectionHeading
            id="home-work-heading"
            title="Selected work"
            description="Four projects that show how I scope, build, ship, and measure production software."
          />
          <div className="home-work__grid">
            {flagships.map((project, index) => (
              <ProjectRow
                key={project.slug}
                project={project}
                rank={index + 1}
                evidence={[]}
              />
            ))}
          </div>
          <Link
            href="/projects"
            className="detail-cta detail-cta--secondary home-work__all"
            data-umami-event="home-cta"
            data-umami-event-target="all-projects"
          >
            All {publicCount} public projects →
          </Link>
        </section>

        {/* 3 — every recorded measurement, grouped under its project */}
        <section className="home-proof" aria-labelledby="home-proof-heading">
          <SectionHeading
            id="home-proof-heading"
            title="Measured proof"
            description="Recorded outcomes with the method, source, and date behind each number."
          />
          <div className="home-proof__groups">
            {measuredProjects.map((project) => {
              const headingId = `home-proof-${project.slug}-heading`;
              return (
                <section
                  key={project.slug}
                  className="home-proof__group"
                  aria-labelledby={headingId}
                  data-evidence-project={project.slug}
                >
                  <h3 id={headingId} className="home-proof__project">
                    {project.displayName}
                  </h3>
                  <EvidenceTable
                    records={project.measured}
                    ariaLabel={`${project.displayName} measured evidence`}
                  />
                </section>
              );
            })}
          </div>
        </section>

        {/* 4 — the three capabilities the selected work supports */}
        <section
          className="home-capabilities"
          aria-labelledby="home-capabilities-heading"
        >
          <SectionHeading
            id="home-capabilities-heading"
            title="Capabilities"
            description="Three areas of depth, with the projects that demonstrate each one."
          />
          <div className="home-capabilities__rows">
            {capabilityRows.map((capability) => {
              const meta = capabilityMeta[capability.id];
              return (
                <article
                  key={capability.id}
                  className="home-capability"
                  data-capability={capability.id}
                >
                  <h3 className="home-capability__title">{meta.label}</h3>
                  <p className="home-capability__description">
                    {meta.description}
                  </p>
                  <ul
                    className="home-capability__projects"
                    aria-label={`${meta.label} projects`}
                  >
                    {capability.projects.map((project) => (
                      <li key={project.slug}>
                        <Link href={`/projects/${project.slug}`}>
                          {project.displayName}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </article>
              );
            })}
          </div>
        </section>

        {/* 5 — public activity with an honest fallback and as-of date */}
        <section
          className="home-activity"
          aria-labelledby="home-activity-heading"
        >
          <SectionHeading
            id="home-activity-heading"
            title="Current activity"
            description="Recent public work, pulled from GitHub."
          />
          <ActivityLedger
            summary={signal}
            fallback={
              <Link href="/projects">
                All {publicCount} public projects →
              </Link>
            }
          />
        </section>

        {/* 6 — closing action */}
        <ContactClose
          id="home-contact"
          title="Open to the right role"
          actions={
            <>
              <a
                href={`mailto:${basics.email}`}
                className="detail-cta"
                data-umami-event="contact-email"
                data-umami-event-source="home"
              >
                Email {basics.email}
              </a>
              <Link
                href="/resume"
                className="detail-cta detail-cta--secondary"
                data-umami-event="home-cta"
                data-umami-event-target="resume"
              >
                View web résumé
              </Link>
              <Link
                href="/about"
                className="detail-cta detail-cta--secondary"
                data-umami-event="home-cta"
                data-umami-event-target="about"
              >
                About
              </Link>
            </>
          }
        >
          Hiring for a role like this? Send the role, scope, and decision
          timeline. The portfolio carries the technical evidence; email starts
          the conversation.
        </ContactClose>
      </PageShell>
    </div>
  );
}
