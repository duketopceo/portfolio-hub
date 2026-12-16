"use client";

import Link from "next/link";
import { GROUP_ACTIVE_EVENT, GROUP_EVENT } from "@/lib/gravity-map";
import { useEffect, useState } from "react";
import { EnrichedProject } from "@/lib/types";
import {
  CAPABILITY_IDS,
  capabilityMeta,
  isCapabilityId,
  type CapabilityId,
} from "@/data/capability-meta";
import { isProjectLive } from "@/lib/deployments";
import { leadProjects, restProjects } from "@/lib/ranking-core";
import ProjectCard from "./ProjectCard";

interface FilterBarProps {
  /** Ranked order (src/lib/ranking.ts). Private entries are dropped here as well as on the server. */
  projects: EnrichedProject[];
  /** Private and client projects: counted, never named (plan R11). */
  privateCount?: number;
}

type StatusId = "all" | "live" | "released" | "experiment";

const STATUSES: { key: StatusId; label: string }[] = [
  { key: "all", label: "Any status" },
  { key: "live", label: "Live" },
  { key: "released", label: "Released" },
  { key: "experiment", label: "Experiment" },
];

const groups: { key: CapabilityId | "all"; label: string; color: string }[] = [
  { key: "all", label: "All", color: "var(--color-accent)" },
  ...CAPABILITY_IDS.map((id) => ({
    key: id,
    label: capabilityMeta[id].label,
    color: capabilityMeta[id].color,
  })),
];

function matchesStatus(p: EnrichedProject, status: StatusId): boolean {
  const live = isProjectLive(p);
  const released = Boolean(p.latestRelease);
  if (status === "live") return live;
  if (status === "released") return released;
  if (status === "experiment") return !live && !released;
  return true;
}

function matchesQuery(p: EnrichedProject, q: string): boolean {
  if (!q) return true;
  return [p.displayName, p.tagline, ...p.techStack].some((t) => t.toLowerCase().includes(q));
}

/** Tier A and B get a card; tier C and untiered entries are one-line rows (plan R10). */
const isStrong = (p: EnrichedProject) =>
  p.showcaseCard?.tier === "A" || p.showcaseCard?.tier === "B";

/**
 * The archive on /projects: search, capability and status filters over every
 * public listed project, in ranking order. Unfiltered, the flagships lead.
 */
export default function FilterBar({ projects, privateCount = 0 }: FilterBarProps) {
  const [activeGroup, setActiveGroup] = useState<CapabilityId | "all">("all");
  const [status, setStatus] = useState<StatusId>("all");
  const [query, setQuery] = useState("");

  // /projects?group=<id> (map links) opens on that group; anything else,
  // including the retired ?category=, is ignored.
  useEffect(() => {
    const wanted = new URLSearchParams(window.location.search).get("group");
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the query string only exists in the browser; reading it during render would mismatch the static HTML.
    if (isCapabilityId(wanted)) setActiveGroup(wanted);
    const onGroup = (e: Event) => {
      const id = (e as CustomEvent<string>).detail;
      if (isCapabilityId(id)) setActiveGroup(id);
    };
    window.addEventListener(GROUP_EVENT, onGroup);
    return () => window.removeEventListener(GROUP_EVENT, onGroup);
  }, []);

  // Tell the gravity map which group is showing so it can mark it.
  useEffect(() => {
    window.dispatchEvent(new CustomEvent(GROUP_ACTIVE_EVENT, { detail: activeGroup }));
  }, [activeGroup]);

  const visible = projects.filter((p) => !p.private);
  const q = query.trim().toLowerCase();
  const filtering = activeGroup !== "all" || status !== "all" || q !== "";
  // `projects` arrives in ranking order; filtering keeps that order.
  const filtered = visible.filter(
    (p) =>
      (activeGroup === "all" || p.capability === activeGroup) &&
      matchesStatus(p, status) &&
      matchesQuery(p, q)
  );
  const flagships = filtering ? [] : leadProjects(filtered);
  const rest = filtering ? filtered : restProjects(filtered);
  const strong = rest.filter(isStrong);
  const small = rest.filter((p) => !isStrong(p));

  const clear = () => {
    setActiveGroup("all");
    setStatus("all");
    setQuery("");
  };

  return (
    <div className="catalog-panel" id="project-catalog">
      <div className="catalog-toolbar catalog-toolbar--stacked">
        <label className="catalog-search">
          <span className="sr-only">Search projects</span>
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by name, description or stack (Rust, MCP, Next.js…)"
            className="catalog-search__input"
            data-umami-event="catalog-search"
          />
        </label>
        <div className="catalog-toolbar__row">
          <div
            className="catalog-pills filter-pills-row"
            role="group"
            aria-label="Filter by capability"
          >
            {groups.map((cat) => {
              const count =
                cat.key === "all"
                  ? visible.length
                  : visible.filter((p) => p.capability === cat.key).length;
              if (count === 0 && cat.key !== "all") return null;
              const active = activeGroup === cat.key;
              return (
                <button
                  key={cat.key}
                  type="button"
                  aria-pressed={active}
                  id={`catalog-filter-${cat.key}`}
                  onClick={() => setActiveGroup(cat.key)}
                  data-umami-event="catalog-filter"
                  data-umami-event-group={cat.key}
                  className={`catalog-pill${active ? " catalog-pill--active" : ""}`}
                  style={{ "--pill-accent": cat.color } as React.CSSProperties}
                >
                  <span className="catalog-pill__label">{cat.label}</span>
                  <span className="catalog-pill__count" aria-label={`${count} projects`}>
                    {count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
        <div className="catalog-toolbar__row">
          <div className="catalog-pills filter-pills-row" role="group" aria-label="Filter by status">
            {STATUSES.map((s) => {
              const active = status === s.key;
              return (
                <button
                  key={s.key}
                  type="button"
                  aria-pressed={active}
                  id={`catalog-status-${s.key}`}
                  onClick={() => setStatus(s.key)}
                  data-umami-event="catalog-status"
                  data-umami-event-status={s.key}
                  className={`catalog-pill${active ? " catalog-pill--active" : ""}`}
                >
                  <span className="catalog-pill__label">{s.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <p className="catalog-results-meta" aria-live="polite">
        <span className="catalog-results-meta__n">{filtered.length}</span>
        <span>
          {" "}
          project{filtered.length !== 1 ? "s" : ""} shown
        </span>
        {!filtering && <span> · ranked, strongest first</span>}
      </p>

      {filtered.length === 0 ? (
        <div className="catalog-empty">
          <p>No projects match these filters.</p>
          <button type="button" className="detail-cta detail-cta--secondary" onClick={clear}>
            Clear filters
          </button>
        </div>
      ) : (
        <>
          {flagships.length > 0 && (
            <section className="projects-leads" aria-labelledby="projects-leads-heading">
              <h2 id="projects-leads-heading" className="category-group__title">
                Flagship work
              </h2>
              <div className="lead-grid">
                {flagships.map((p, i) => (
                  <ProjectCard key={p.slug} project={p} variant="flagship" rank={i + 1} />
                ))}
              </div>
            </section>
          )}
          {strong.length > 0 && (
            <section className="projects-strong" aria-labelledby="projects-strong-heading">
              <h2 id="projects-strong-heading" className="category-group__title">
                {filtering ? "Projects" : "More shipped work"}
              </h2>
              <div className="catalog-grid">
                {strong.map((p) => (
                  <ProjectCard key={p.slug} project={p} />
                ))}
              </div>
            </section>
          )}
          {small.length > 0 && (
            <details className="catalog-small" open={filtering || undefined}>
              <summary className="catalog-small__summary">
                Smaller tools, plugins and experiments ({small.length})
              </summary>
              <ul className="catalog-small__list">
                {small.map((p) => (
                  <li key={p.slug} className="catalog-small__row">
                    <Link href={`/projects/${p.slug}`} prefetch={false}>
                      {p.displayName}
                    </Link>
                    <span className="catalog-small__tagline">{p.tagline}</span>
                    {isCapabilityId(p.capability) && (
                      <span className="catalog-small__group">
                        {capabilityMeta[p.capability].label}
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            </details>
          )}
        </>
      )}

      {privateCount > 0 && (
        <p className="catalog-private">
          Plus {privateCount} private and client projects, details on request.
        </p>
      )}
    </div>
  );
}
