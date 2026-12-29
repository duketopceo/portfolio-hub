import { getEnrichedProjects } from "@/lib/github";
import FilterBar from "@/components/FilterBar";
import { toClientProject } from "@/lib/client-project";
import { PageHeader, PageShell, SectionHeading } from "@/components/design";
import { rankProjects } from "@/lib/ranking";
import { earlierWork } from "@/lib/catalog";
import { publicGithubUrl } from "@/lib/github-public-url";

/** UTC year from the bot-owned catalog creation date; never invent one. */
function earlierWorkYear(repoCreatedAt: string | undefined): string {
  if (!repoCreatedAt) return "Unknown";
  const date = new Date(`${repoCreatedAt}T00:00:00Z`);
  return Number.isNaN(date.getTime()) ? "Unknown" : String(date.getUTCFullYear());
}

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
        metadata={[{ content: `${clientProjects.length} public projects` }]}
        title="Work"
        lede="Search and filter every public project by capability, status, or stack."
      />

      <FilterBar projects={clientProjects} privateCount={privateCount} />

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
        <div className="dossier-services hidden overflow-x-auto xl:block">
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
                    <td>{earlierWorkYear(p.repoCreatedAt)}</td>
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
        <ul className="grid gap-5 xl:hidden" data-earlier-work-mobile>
          {earlier.map((p) => {
            const href = publicGithubUrl(p.private, p.repoName);
            return (
              <li
                key={p.slug}
                data-earlier-work-card
                className="grid gap-3 border-b border-[var(--color-border)] pb-5 last:border-b-0"
              >
                <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                  <h3
                    data-earlier-work-name
                    className="min-w-0 font-mono text-xs uppercase tracking-[0.06em] text-[var(--color-text-faint)]"
                  >
                    {p.displayName}
                  </h3>
                  <p className="flex shrink-0 items-baseline gap-2">
                    <span className="font-mono text-xs uppercase tracking-[0.06em] text-[var(--color-text-faint)]">
                      Year
                    </span>
                    <span data-earlier-work-year className="font-mono text-xs">
                      {earlierWorkYear(p.repoCreatedAt)}
                    </span>
                  </p>
                </div>
                <p className="text-sm text-[var(--color-text-muted)]">{p.tagline}</p>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <span
                    data-earlier-work-source-label
                    className="font-mono text-xs uppercase tracking-[0.06em] text-[var(--color-text-faint)]"
                  >
                    Source
                  </span>
                  {href && (
                    <a
                      href={href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="detail-nav-link inline-flex min-h-11 items-center whitespace-nowrap"
                      data-earlier-work-source-link
                    >
                      GitHub ↗
                    </a>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      </section>
    </PageShell>
  );
}
