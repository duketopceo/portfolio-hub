import Link from "next/link";
import {
  basics,
  skills,
  work,
  education,
  awards,
  resumeRevisionDate,
} from "@/data/resume";
import { rankedResumeProjects } from "@/lib/resume-order";
import { ActionRow, PageHeader, SectionHeading } from "@/components/design";

export function ResumeDocument() {
  return (
    <div className="resume-doc">
      <div className="resume-doc__hero">
        <PageHeader
          className="resume-doc__page-head"
          eyebrow={<span className="resume-doc__eyebrow">{basics.label}</span>}
          title={<span className="resume-doc__name">{basics.name}</span>}
          lede={<span className="resume-doc__headline">{basics.headline}</span>}
        />

        <ul className="resume-doc__contact">
          <li>
            <a href={`mailto:${basics.email}`}>{basics.email}</a>
          </li>
          <li>
            {basics.location.city}, {basics.location.region} · Remote, US
          </li>
          {basics.profiles.map((p) => (
            <li key={p.url}>
              <a href={p.url} target="_blank" rel="noopener noreferrer">
                {p.network === "GitHub" ? "github.com/duketopceo" : p.username}
              </a>
            </li>
          ))}
        </ul>

        <ActionRow className="resume-doc__actions">
          <a
            href="/resume.pdf"
            target="_blank"
            rel="noopener noreferrer"
            className="detail-cta"
            data-umami-event="resume-download"
            data-umami-event-format="pdf"
          >
            Résumé (PDF)
          </a>
          <Link href="/projects" className="detail-cta detail-cta--secondary">
            Project dossiers →
          </Link>
          <a
            href={`mailto:${basics.email}`}
            className="detail-cta detail-cta--secondary"
            data-umami-event="contact-email"
            data-umami-event-source="resume"
          >
            Email
          </a>
        </ActionRow>
      </div>

      <section
        className="resume-doc__section"
        aria-labelledby="resume-profile-heading"
      >
        <SectionHeading
          id="resume-profile-heading"
          title="Profile"
          className="resume-doc__section-head"
        />
        <p className="resume-doc__prose">{basics.summary}</p>
      </section>

      <section
        className="resume-doc__section"
        aria-labelledby="resume-capabilities-heading"
      >
        <SectionHeading
          id="resume-capabilities-heading"
          title="Core capabilities"
          className="resume-doc__section-head"
        />
        <ul className="resume-doc__skills">
          {skills.map((s) => (
            <li key={s.name} className="resume-doc__skill">
              <h3>{s.name}</h3>
              <p>{s.detail}</p>
            </li>
          ))}
        </ul>
      </section>

      <section
        className="resume-doc__section"
        aria-labelledby="resume-projects-heading"
      >
        <SectionHeading
          id="resume-projects-heading"
          title="Selected projects"
          className="resume-doc__section-head"
        />
        <div className="resume-doc__projects">
          {rankedResumeProjects().map((p) => (
            <article key={p.name} className="resume-doc__project">
              <header className="resume-doc__project-head">
                <h3>{p.name}</h3>
                <div className="resume-doc__project-links">
                  {"caseStudy" in p && p.caseStudy && (
                    p.caseStudy.startsWith(basics.url) ? (
                      <Link href={p.caseStudy.replace(basics.url, "")}>
                        Case study →
                      </Link>
                    ) : (
                      <a
                        href={p.caseStudy}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        Case study ↗
                      </a>
                    )
                  )}
                  {p.url && (
                    <a
                      href={p.url}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      {new URL(p.url).hostname.replace("www.", "")} ↗
                    </a>
                  )}
                </div>
              </header>
              <p className="resume-doc__prose">{p.description}</p>
              {p.highlights.length > 0 && (
                <ul className="resume-doc__bullets">
                  {p.highlights.map((h) => (
                    <li key={h}>{h}</li>
                  ))}
                </ul>
              )}
              {p.stack.length > 0 && (
                <p className="resume-doc__stack">{p.stack.join(" · ")}</p>
              )}
            </article>
          ))}
        </div>
      </section>

      <section
        className="resume-doc__section"
        aria-labelledby="resume-experience-heading"
      >
        <SectionHeading
          id="resume-experience-heading"
          title="Experience"
          className="resume-doc__section-head"
        />
        <div className="resume-doc__timeline">
          {work.map((w) => (
            <article key={`${w.company}-${w.position}`} className="resume-doc__role">
              <div className="resume-doc__role-head">
                <h3>
                  {w.position}
                  <span className="resume-doc__role-at"> · {w.company}</span>
                </h3>
                <p className="resume-doc__role-meta">
                  {w.startDate}–{w.endDate} · {w.location}
                </p>
              </div>
              <ul className="resume-doc__bullets">
                {w.highlights.map((h) => (
                  <li key={h}>{h}</li>
                ))}
              </ul>
            </article>
          ))}
        </div>
      </section>

      <section
        className="resume-doc__section resume-doc__section--split"
        aria-label="Education and awards"
      >
        <div>
          <SectionHeading
            id="resume-education-heading"
            title="Education"
            className="resume-doc__section-head"
          />
          <ul className="resume-doc__bullets">
            {education.map((e) => (
              <li key={e.institution}>
                <strong>
                  {e.studyType}, {e.area}
                </strong>{" "}
                — {e.institution} ({e.startDate}–{e.endDate})
              </li>
            ))}
          </ul>
        </div>
        {awards.length > 0 && (
          <div>
            <SectionHeading
              id="resume-awards-heading"
              title="Awards"
              className="resume-doc__section-head"
            />
            <ul className="resume-doc__bullets">
              {awards.map((a) => (
                <li key={a.title}>
                  <strong>{a.title}</strong> ({a.date}) — {a.summary}
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      <footer
        className="resume-doc__formats"
        aria-label="Machine-readable formats"
      >
        <span className="resume-doc__formats-label">Also available:</span>
        <a
          href="/resume.json"
          data-umami-event="resume-download"
          data-umami-event-format="json"
        >
          JSON
        </a>
        <span aria-hidden>·</span>
        <a
          href="/resume.md"
          data-umami-event="resume-download"
          data-umami-event-format="markdown"
        >
          Markdown
        </a>
        <span aria-hidden>·</span>
        <a
          href="/resume.pdf"
          target="_blank"
          rel="noopener noreferrer"
          data-umami-event="resume-download"
          data-umami-event-format="pdf"
        >
          PDF
        </a>
        <span className="resume-doc__revision">
          Revised <time dateTime={resumeRevisionDate}>{resumeRevisionDate}</time>
        </span>
      </footer>
    </div>
  );
}