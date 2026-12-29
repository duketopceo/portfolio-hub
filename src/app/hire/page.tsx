import Link from "next/link";
import { toClientProject } from "@/lib/client-project";
import {
  ActionRow,
  ContactClose,
  MetricRow,
  PageHeader,
  PageShell,
  SectionHeading,
  SurveyPlate,
} from "@/components/design";
import { FeaturedWork } from "@/components/hire/FeaturedWork";
import HireBackdrop from "@/components/hire/HireBackdrop";
import {
  SelectedMergedContributions,
  UpstreamSummary,
} from "@/components/UpstreamContributions";
import { basics, work } from "@/data/resume";
import { listedProjects } from "@/lib/catalog";
import { featuredSlugs } from "@/lib/featured";
import { getUpstreamContributions } from "@/lib/upstream";

export const metadata = {
  title: "Hire",
  description: `Hire Luke Kimball — ${basics.label}. Email ${basics.email} or read the web résumé.`,
};

export default async function HirePage() {
  const listed = listedProjects();
  const featured = featuredSlugs()
    .map((slug) => listed.find((x) => x.slug === slug))
    .filter((p): p is NonNullable<typeof p> => p !== undefined);
  const upstream = await getUpstreamContributions();
  const { city, region, remote } = basics.location;

  return (
    <PageShell measure="readable">
      <div className="hire-hero">
        <HireBackdrop />
        <PageHeader
          metadata={[
            { content: basics.label },
            {
              content: `${city}, ${region}${remote ? " · remote" : ""}`,
              className: "hidden sm:inline",
            },
          ]}
          eyebrow="Hire"
          title="Engage"
          lede="I build evals, retrieval and agent runtimes, and I measure them on cost and quality."
        />

        <ActionRow className="hire-page__actions">
          <a
            href={`mailto:${basics.email}`}
            className="detail-cta"
            data-umami-event="contact-email"
            data-umami-event-source="hire"
          >
            Email
          </a>
          <Link
            href="/resume"
            className="detail-cta detail-cta--secondary"
            data-umami-event="resume-view"
            data-umami-event-from="hire"
          >
            Web résumé
          </Link>
          <a
            href="/resume.pdf"
            target="_blank"
            rel="noopener noreferrer"
            className="detail-cta detail-cta--secondary"
            data-umami-event="resume-download"
            data-umami-event-format="pdf"
          >
            PDF
          </a>
        </ActionRow>
      </div>

      <FeaturedWork projects={featured.map(toClientProject)} />

      <section
        className="hire-page__section"
        aria-labelledby="hire-experience-heading"
      >
        <SectionHeading
          eyebrow="Experience"
          title={<span id="hire-experience-heading">Experience</span>}
        />
        <div className="ds-stack">
          {work.map((role) => (
            <article key={role.company} className="hire-experience__item">
              <h3 className="hire-experience__company">{role.company}</h3>
              <p className="hire-experience__role">
                {role.position} · {role.startDate}–{role.endDate}
              </p>
              <p className="hire-experience__location">{role.location}</p>
              <p className="hire-experience__summary">{role.summary}</p>
              <ul className="hire-experience__highlights">
                {role.highlights.map((highlight) => (
                  <li key={highlight}>{highlight}</li>
                ))}
              </ul>
            </article>
          ))}
        </div>
      </section>

      <SurveyPlate
        className="hire-page__section"
        metadata={["Upstream", "Contributions"]}
      >
        <div className="hire-page__secondary">
          <SelectedMergedContributions data={upstream} />
          <UpstreamSummary data={upstream} />
          <p>
            <Link href="/about#contributions" className="detail-nav-link">
              See all contributions →
            </Link>
          </p>
        </div>
      </SurveyPlate>

      <section
        id="contact"
        className="hire-page__section"
        aria-label="Contact"
      >
        <SurveyPlate metadata={["Contact registry", "Verified route"]}>
          <dl>
            <MetricRow
              label="Email"
              value={
                <a
                  href={`mailto:${basics.email}`}
                  className="detail-cta"
                  data-umami-event="contact-email"
                  data-umami-event-source="contact"
                >
                  {basics.email}
                </a>
              }
            />
            <MetricRow label="Location" value="Provo, UT · Remote, US" />
            <MetricRow
              label="GitHub"
              value={
                <a
                  href="https://github.com/duketopceo"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="detail-nav-link"
                >
                  github.com/duketopceo ↗
                </a>
              }
            />
            <MetricRow
              label="LinkedIn"
              value={
                <a
                  href="https://linkedin.com/in/lukekimball2789"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="detail-nav-link"
                >
                  linkedin.com/in/lukekimball2789 ↗
                </a>
              }
            />
            <MetricRow
              label="Résumé"
              value={
                <Link href="/resume" className="detail-nav-link">
                  Web résumé →
                </Link>
              }
            />
          </dl>
        </SurveyPlate>
      </section>

      <ContactClose
        className="hire-page__section"
        eyebrow="Contact"
        title="Start the engagement"
        actions={
          <>
            <a
              href={`mailto:${basics.email}`}
              className="detail-cta"
              data-umami-event="contact-email"
              data-umami-event-source="hire-close"
            >
              Email {basics.email}
            </a>
            <Link
              href="/resume"
              className="detail-cta detail-cta--secondary"
              data-umami-event="resume-view"
              data-umami-event-from="hire"
            >
              View web résumé
            </Link>
          </>
        }
      >
        Send the role, scope, and decision timeline. The portfolio carries the
        technical evidence; email starts the conversation.
      </ContactClose>
    </PageShell>
  );
}
