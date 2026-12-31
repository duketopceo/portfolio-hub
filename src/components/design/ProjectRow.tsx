import Link from "next/link";
import { capabilityOf } from "@/data/capability-meta";
import { isProjectLive, projectLiveHref } from "@/lib/deployments";
import { publicGithubUrl } from "@/lib/github-public-url";
import type { ProjectMeasure } from "@/lib/types";
import { ActionRow } from "./ActionRow";
import { cx } from "./cx";
import { EvidenceTable } from "./EvidenceTable";
import { StatusMark } from "./StatusMark";

export interface ProjectRowProject {
  slug: string;
  displayName: string;
  private: boolean;
  outcome?: string;
  tagline?: string;
  capability?: string;
  category?: string;
  repoName?: string;
  repoOwner?: string;
  /** Already gated by the server; private rows still never render it. */
  githubUrl?: string | null;
  liveUrl?: string;
  demoUrl?: string;
  demoOffline?: boolean;
  siteOnly?: boolean;
  measured?: readonly ProjectMeasure[];
}

const GITHUB_SEGMENT = /^[A-Za-z0-9_.-]+$/;
const GITHUB_REPOSITORY_URL =
  /^https:\/\/github\.com\/[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+\/?$/;

function repositoryHref(project: ProjectRowProject): string | null {
  if (project.private || project.siteOnly) return null;

  // Enriched projects always carry the server-gated value. Treat null as
  // authoritative; only derive a URL for lighter callers that omit the field.
  if (project.githubUrl !== undefined) {
    const gatedUrl = project.githubUrl?.trim();
    return gatedUrl && GITHUB_REPOSITORY_URL.test(gatedUrl) ? gatedUrl : null;
  }

  const owner = project.repoOwner?.trim() || "duketopceo";
  const repo = project.repoName?.trim();
  if (repo && GITHUB_SEGMENT.test(owner) && GITHUB_SEGMENT.test(repo)) {
    return publicGithubUrl(false, repo, owner);
  }
  return null;
}

function liveHref(project: ProjectRowProject): string | null {
  if (project.private || !isProjectLive(project)) return null;
  const href = projectLiveHref(project)?.trim();
  if (!href) return null;
  if (href.startsWith("/") && !href.startsWith("//")) return href;

  try {
    const url = new URL(href);
    return url.protocol === "https:" || url.protocol === "http:" ? href : null;
  } catch {
    return null;
  }
}

function localDossierHref(slug: string): string {
  return `/projects/${encodeURIComponent(slug)}`;
}

export function ProjectRow({
  project,
  rank,
  evidence,
  headingLevel = 3,
  capabilityLabel,
  className,
}: {
  project: ProjectRowProject;
  rank?: number;
  /** Overrides project.measured when the caller has a prepared record set. */
  evidence?: readonly ProjectMeasure[];
  headingLevel?: 2 | 3 | 4;
  capabilityLabel?: string;
  className?: string;
}) {
  const Heading = `h${headingLevel}` as "h2" | "h3" | "h4";
  const isPrivate = project.private === true;
  const sourceHref = repositoryHref(project);
  const live = liveHref(project);
  const capability =
    capabilityLabel ?? capabilityOf(project)?.label ?? project.category;
  const outcome = project.outcome ?? project.tagline;
  const records = evidence ?? project.measured ?? [];
  const hasRank = rank !== undefined && Number.isFinite(rank) && rank > 0;
  const status = isPrivate
    ? { label: "Private source", tone: "restricted" as const }
    : live
      ? { label: "Live", tone: "live" as const }
      : sourceHref
        ? { label: "Public source", tone: "neutral" as const }
        : project.siteOnly
          ? { label: "On-site", tone: "neutral" as const }
          : { label: "Case study", tone: "neutral" as const };

  return (
    <article
      className={cx("ds-project-row", className)}
      data-private={isPrivate ? "true" : undefined}
    >
      {hasRank && (
        <div className="ds-project-row__rank">
          <span aria-hidden="true">{String(rank).padStart(2, "0")}</span>
          <span className="ds-project-row__rank-label">Rank {rank}</span>
        </div>
      )}

      <div className="ds-project-row__body">
        <div className="ds-project-row__meta">
          {capability && (
            <span className="ds-project-row__capability">{capability}</span>
          )}
          <StatusMark tone={status.tone}>{status.label}</StatusMark>
        </div>
        <Heading className="ds-project-row__title">
          {project.displayName}
        </Heading>
        {outcome && <p className="ds-project-row__outcome">{outcome}</p>}
        {records.length > 0 && (
          <div className="ds-project-row__evidence">
            <p className="ds-project-row__evidence-label">Measured evidence</p>
            <EvidenceTable records={records} />
          </div>
        )}
      </div>

      <ActionRow className="ds-project-row__actions">
        <Link
          href={localDossierHref(project.slug)}
          className="ds-project-row__action"
        >
          View case study
        </Link>
        {sourceHref && (
          <a
            href={sourceHref}
            className="ds-project-row__action"
            target="_blank"
            rel="noopener noreferrer"
          >
            Source
          </a>
        )}
        {live && (
          <a
            href={live}
            className="ds-project-row__action"
            target={live.startsWith("/") ? undefined : "_blank"}
            rel={live.startsWith("/") ? undefined : "noopener noreferrer"}
          >
            Live
          </a>
        )}
      </ActionRow>
    </article>
  );
}
