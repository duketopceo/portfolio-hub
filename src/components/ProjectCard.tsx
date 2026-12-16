import Link from "next/link";
import { capabilityAccent, capabilityLabel } from "@/data/capability-meta";
import { categoryMeta } from "@/data/category-meta";
import { isProjectLive, projectLiveHref } from "@/lib/deployments";
import { cardOf, isShowcaseEligible } from "@/lib/showcase";
import { mediaAsset, type EnrichedProject } from "@/lib/types";
import { catColors, formatMonthYear } from "@/lib/utils";
import ShowcaseMedia from "./showcase/ShowcaseMedia";

interface ProjectCardProps {
  project: EnrichedProject;
  /** `flagship` is the home band (rank, poster, play affordance); `archive` is every other list. */
  variant?: "flagship" | "archive";
  /** One-based ranking position; shown on flagship cards only. */
  rank?: number;
  /** Show the figure above the body. Off in full-width lists (About). */
  media?: boolean;
}

/**
 * The one project card (plan 2026-12-16 KTD3). Same order everywhere: figure,
 * capability, name, outcome, measured proof, links, stack. A flagship's
 * figure is its video poster with a play affordance (never autoplay); an
 * archive card's figure is its showcase thumbnail.
 */
export default function ProjectCard({
  project,
  variant = "archive",
  rank,
  media = true,
}: ProjectCardProps) {
  const flagship = variant === "flagship";
  const meta = categoryMeta[project.category];
  const video = mediaAsset(project.media.release) ?? mediaAsset(project.media.demo);
  const dossier = `/projects/${project.slug}`;
  const figureHref = flagship && video ? `${dossier}#video` : dossier;
  const accent = capabilityAccent(project, catColors);
  const live = isProjectLive(project);
  const measured = project.measured ?? [];
  const liveHref = projectLiveHref(project);
  const liveIsExternal = liveHref?.startsWith("http") ?? false;
  const release = project.private ? undefined : project.latestRelease;
  const releasedOn = release ? formatMonthYear(release.publishedAt) : "";
  const githubUrl = project.private ? null : project.githubUrl;
  const showFigure = media && (flagship || isShowcaseEligible(project.slug));
  // Same-origin thumbnail first: it is small and never blocked by the media host.
  const poster = project.showcaseCard?.thumbnail ?? video?.poster;

  return (
    <article
      className={`lead-card${flagship ? "" : " lead-card--archive"}`}
      style={{ "--card-accent": accent } as React.CSSProperties}
      data-variant={variant}
      data-lead-rank={flagship ? rank : undefined}
      data-has-video={video ? "true" : "false"}
      data-showcase-host
    >
      {showFigure && (
        <Link
          href={figureHref}
          className="lead-card__figure"
          prefetch={false}
          aria-label={
            flagship && video
              ? `Watch the ${project.displayName} video`
              : `Open the ${project.displayName} dossier`
          }
          data-umami-event={flagship ? "lead-card-open" : "survey-file-open"}
          data-umami-event-slug={project.slug}
          data-umami-event-kind={flagship && video ? "video" : "dossier"}
        >
          {flagship && poster ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={poster}
              alt=""
              className="lead-card__poster"
              loading="lazy"
              decoding="async"
            />
          ) : (
            <ShowcaseMedia
              slug={project.slug}
              name={project.displayName}
              capability={project.capability}
              accent={accent}
              card={cardOf(project)}
              mode="hover"
            />
          )}
          {flagship && video && (
            <span className="lead-card__play" aria-hidden>
              <svg className="lead-card__play-icon" viewBox="0 0 10 10" aria-hidden>
                <path d="M1.5 0.5 9 5 1.5 9.5z" />
              </svg>
              Watch
            </span>
          )}
        </Link>
      )}

      <div className="lead-card__body">
        <p className="lead-card__kicker">
          {flagship && rank !== undefined && (
            <span className="lead-card__rank">{String(rank).padStart(2, "0")}</span>
          )}
          <span>{capabilityLabel(project, meta?.label)}</span>
          {live && <span className="lead-card__live">Live</span>}
          {project.private && <span className="lead-card__private">Private</span>}
        </p>
        <h3 className="lead-card__title">
          <Link href={dossier} prefetch={false}>
            {project.displayName}
          </Link>
        </h3>
        <p className="lead-card__outcome">{project.outcome ?? project.tagline}</p>
        <div className="lead-card__proof">
          {measured.length > 0 && (
            <dl className="lead-card__metrics">
              {measured.slice(0, 2).map((m) => (
                <div key={m.label} className="lead-card__metric">
                  <dt>{m.label}</dt>
                  <dd>{m.value}</dd>
                </div>
              ))}
            </dl>
          )}
          <p className="lead-card__proof-links">
            {measured.length > 0 && (
              <Link href={`${dossier}#evidence`} prefetch={false} className="lead-card__link">
                Sources and method
              </Link>
            )}
            {liveHref && (
              <a
                href={liveHref}
                className="lead-card__link"
                {...(liveIsExternal ? { target: "_blank", rel: "noopener noreferrer" } : {})}
              >
                {liveIsExternal ? "Live ↗" : "Demo"}
              </a>
            )}
            {githubUrl && (
              <a
                href={githubUrl}
                className="lead-card__link"
                target="_blank"
                rel="noopener noreferrer"
              >
                Code ↗
              </a>
            )}
            {release && (
              <a
                href={release.url}
                className="lead-card__link lead-card__release"
                data-testid="latest-release-pill"
                data-release-url={release.url}
                target="_blank"
                rel="noopener noreferrer"
                title="Latest release"
              >
                {release.tag}
                {releasedOn ? ` · ${releasedOn}` : ""}
              </a>
            )}
          </p>
        </div>
        <ul className="lead-card__stack" aria-label="Stack">
          {project.techStack.slice(0, 4).map((t) => (
            <li key={t}>{t}</li>
          ))}
        </ul>
        <Link href={dossier} className="lead-card__cta detail-nav-link" prefetch={false}>
          {flagship ? "Read the case study →" : "Open dossier →"}
        </Link>
      </div>
    </article>
  );
}
