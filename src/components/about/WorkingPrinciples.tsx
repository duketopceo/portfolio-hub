import Link from "next/link";
import { SectionHeading } from "@/components/design";
import { listedProjects } from "@/lib/catalog";
import type { ProjectConfig } from "@/lib/types";

type PrincipleField = "approach" | "decision";

interface PrincipleSource {
  slug: "argus" | "orchestral";
  /** Short label quoted from the project's own case-study copy. */
  title: string;
  field: PrincipleField;
}

const PRINCIPLE_SOURCES: readonly PrincipleSource[] = [
  {
    slug: "orchestral",
    title: "Mechanical verdict",
    field: "decision",
  },
  {
    slug: "argus",
    title: "Reproduce-before-block",
    field: "decision",
  },
  {
    slug: "argus",
    title: "Heal-on-drift",
    field: "approach",
  },
];

function principleText(
  project: ProjectConfig | undefined,
  field: PrincipleField,
): string | null {
  return project?.caseStudy?.[field] ?? null;
}

/** Three working principles quoted from the flagship case studies. Each links
 *  to the project's measured evidence rather than making a new claim. */
export function WorkingPrinciples() {
  const projects = new Map(
    listedProjects().map((project) => [project.slug, project]),
  );

  const principles = PRINCIPLE_SOURCES.flatMap((source) => {
    const project = projects.get(source.slug);
    const text = principleText(project, source.field);
    if (!project || !text) return [];
    return [{ ...source, text }];
  });

  return (
    <section
      className="cosmic-page-section"
      aria-labelledby="working-principles-heading"
    >
      <SectionHeading
        eyebrow="Principles"
        title={
          <span id="working-principles-heading">Working principles</span>
        }
      />
      <div className="about-principles">
        {principles.map((principle) => (
          <article key={principle.title} className="about-principle">
            <h3 className="about-principle__title">{principle.title}</h3>
            <p className="about-principle__text">{principle.text}</p>
            <Link
              href={`/projects/${principle.slug}#evidence`}
              className="about-principle__link"
            >
              {projects.get(principle.slug)?.displayName ?? principle.slug}{" "}
              evidence →
            </Link>
          </article>
        ))}
      </div>
    </section>
  );
}
