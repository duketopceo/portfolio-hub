import { getEnrichedProjects } from "@/lib/github";
import FilterBar from "@/components/FilterBar";
import { toClientProject } from "@/lib/client-project";
import { PageHeader, PageShell, SectionHeading } from "@/components/design";
import { rankProjects } from "@/lib/ranking";
import GravityMap from "@/components/GravityMap";
import { toGravityInput } from "@/lib/gravity-map";
import { earlierWork } from "@/lib/catalog";
import { publicGithubUrl } from "@/lib/github-public-url";

/** Year each archived repo was created (GitHub createdAt, 2026-10-20 audit). */
const EARLIER_WORK_YEAR: Record<string, number> = {
  "ai-debate-arena": 2026,
  "finance-frenzy": 2025,
  "quiz-the-best": 2025,
  "etl-pipeline": 2025,
  "chronicle-weaver": 2025,
  "collaborative-essay": 2026,
};

export const revalidate = 3600;

export const metadata = {
  title: "Work",
  description:
    "Every public project by Luke Kimball, searchable by name and stack, filterable by capability and status: live, released or experiment.",
};

export default async function ProjectsPage() {
  const projects = await getEnrichedProjects();
  // Ranked order: the pinned flagships, then everything by score (src/lib/ranking.ts).
  const ranked = rankProjects(projects);
  // Private entries are counted, never sent to the client by name (plan R11).
  const privateCount = ranked.filter((p) => p.private).length;
  const clientProjects = ranked.filter((p) => !p.private).map(toClientProject);
  // Private earlier work is never rendered, not even by name.
  const earlier = earlierWork().filter((p) => !p.private);

  return (
    <PageShell>
      <PageHeader
        metadata={[
          { content: "Archive" },
          { content: `${clientProjects.length} public projects` },
        ]}
        title="Work"
        lede="Every public project in one place. Search by name or stack, or filter by capability and status."
      />

      <FilterBar projects={clientProjects} privateCount={privateCount} />

      <details className="projects-map">
        <summary className="catalog-small__summary">Map view</summary>
        <GravityMap projects={toGravityInput(ranked)} />
      </details>

      <section
        id="earlier-work"
        className="cosmic-page-section"
        aria-labelledby="earlier-work-heading"
      >
        <SectionHeading
          eyebrow="Fig. 02"
          title={<span id="earlier-work-heading">Earlier work</span>}
          description="Archived public repositories. They keep a source link and no dossier."
        />
        <div className="dossier-services overflow-x-auto">
          <table className="dossier-services__table">
            <caption className="sr-only">Earlier work, archived repositories</caption>
            <thead>
              <tr>
                <th scope="col">Name</th>
                <th scope="col">Description</th>
                <th scope="col">Year</th>
                <th scope="col">Source</th>
              </tr>
            </thead>
            <tbody>
              {earlier.map((p) => {
                const href = publicGithubUrl(p.private, p.repoName);
                return (
                  <tr key={p.slug}>
                    <th scope="row">{p.displayName}</th>
                    <td>{p.tagline}</td>
                    <td>{EARLIER_WORK_YEAR[p.slug] ?? "—"}</td>
                    <td>
                      {href && (
                        <a
                          href={href}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="detail-nav-link"
                        >
                          GitHub ↗
                        </a>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </PageShell>
  );
}
