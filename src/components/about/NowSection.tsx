import { ProjectRow, SectionHeading } from "@/components/design";
import PullRequestsPanel from "@/components/PullRequestsPanel";
import { listedProjects } from "@/lib/catalog";
import { rankProjects } from "@/lib/ranking";

const NOW_PROJECT_COUNT = 3;

/** "Now" block for /about#now — three public projects from the ranked catalog.
 *  The live open-PR table stays behind a disclosure so the default About
 *  narrative is curated rather than an activity feed. */
export function NowSection() {
  const recent = rankProjects(listedProjects())
    .filter((project) => !project.private)
    .slice(0, NOW_PROJECT_COUNT);

  return (
    <section
      id="now"
      className="cosmic-page-section"
      aria-labelledby="now-heading"
    >
      <SectionHeading
        eyebrow="Now"
        title={<span id="now-heading">What I&apos;m working on</span>}
      />

      <div className="now-projects">
        {recent.map((project, index) => (
          <ProjectRow key={project.slug} project={project} rank={index + 1} />
        ))}
      </div>

      <details id="now-prs" className="now-prs">
        <summary className="now-prs__summary">Open pull requests</summary>
        <div className="now-prs__body">
          <p className="now-prs__description">
            Across catalog repositories.
          </p>
          <PullRequestsPanel />
        </div>
      </details>
    </section>
  );
}
