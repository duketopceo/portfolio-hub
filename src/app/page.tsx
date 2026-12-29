import Link from "next/link";
import { getEnrichedProjects } from "@/lib/github";
import { leadProjects, rankProjects } from "@/lib/ranking";
import { getSignalActivity } from "@/lib/github-activity";
import { buildSignalSummary } from "@/lib/signal-summary";
import { SignalGlance } from "@/components/SignalGlance";
import ProjectCard from "@/components/ProjectCard";
import CapabilityOrbit from "@/components/capability-orbit/CapabilityOrbit";
import { buildCapabilityOrbit } from "@/lib/capability-orbit";
import { basics, coreStack } from "@/data/resume";
import { GITHUB_URL } from "@/data/site-nav";
import { ActionRow, PageShell, SectionHeading } from "@/components/design";

export const revalidate = 3600;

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
  // The first screen's proof: the first flagship that carries a measured result.
  const proofProject = flagships.find((p) => (p.measured ?? []).length > 0);
  const proof = proofProject?.measured?.[0];
  const { city, region } = basics.location;

  return (
    <div className="home">
      {/* 1 — first screen: who, what, where, how to reach him, one measured result; the map beside it */}
      <section className="landing" aria-labelledby="home-title">
        <div className="landing__words">
          <p className="landing__eyebrow">
            Applied AI engineer · {city}, {region} · Open to remote
          </p>
          <h1 id="home-title" className="landing__name">
            Luke
            <br />
            Kimball
          </h1>
          <p className="landing__lede">
            I build evals, retrieval and agent runtimes, and I measure them on
            cost and quality.
          </p>
          <p className="landing__stack" aria-label="Core stack">
            {coreStack.join(" · ")}
          </p>
          {proofProject && proof && (
            <Link
              href={`/projects/${proofProject.slug}#evidence`}
              className="landing__proof"
              prefetch={false}
              data-umami-event="home-proof"
              data-umami-event-slug={proofProject.slug}
            >
              <span className="landing__proof-label">
                {proofProject.displayName} · {proof.label}
              </span>
              <span className="landing__proof-value">{proof.value}</span>
              <span className="landing__proof-method">Sources and method →</span>
            </Link>
          )}
          <ActionRow className="landing__actions">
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
        <div className="landing__map">
          <CapabilityOrbit data={capabilityOrbit} />
        </div>
      </section>

      <PageShell className="home-flow" measure="wide">
        {/* 2 — the four flagships, then the way into everything else */}
        <section className="home-work" aria-labelledby="home-flagships-heading">
          <SectionHeading
            eyebrow="Flagship work"
            title={<span id="home-flagships-heading">Four projects, measured</span>}
            description="Each one has a case study, the source, and a number from a recorded run where one exists."
          />
          <div className="lead-grid">
            {flagships.map((p, i) => (
              <ProjectCard key={p.slug} project={p} variant="flagship" rank={i + 1} />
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

        {/* 3 — compact activity strip */}
        <section
          className="home-transmissions"
          aria-labelledby="home-transmissions-heading"
        >
          <div className="home-section__head">
            <h2 id="home-transmissions-heading">Recent engineering signal</h2>
          </div>
          <SignalGlance summary={signal} />
        </section>

        {/* 4 — closing action */}
        <section className="home-close" aria-label="Next steps">
          <p className="home-close__line">
            Hiring for applied AI or agent infrastructure?
          </p>
          <ActionRow>
            <Link
              href="/hire"
              className="detail-cta"
              data-umami-event="home-cta"
              data-umami-event-target="hire"
            >
              Work with me →
            </Link>
            <Link
              href="/about"
              className="detail-cta detail-cta--secondary"
              data-umami-event="home-cta"
              data-umami-event-target="about"
            >
              About
            </Link>
          </ActionRow>
        </section>
      </PageShell>
    </div>
  );
}
