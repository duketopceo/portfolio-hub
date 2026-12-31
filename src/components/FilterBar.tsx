"use client";

import Link from "next/link";
import {
  GROUP_ACTIVE_EVENT,
  GROUP_EVENT,
  toGravityInput,
} from "@/lib/gravity-map";
import { useEffect, useMemo, useRef, useState } from "react";
import { EnrichedProject } from "@/lib/types";
import {
  CAPABILITY_IDS,
  capabilityMeta,
  isCapabilityId,
  type CapabilityId,
} from "@/data/capability-meta";
import { isProjectLive } from "@/lib/deployments";
import { leadProjects, restProjects } from "@/lib/ranking-core";
import { isShowcaseEligible } from "@/lib/showcase";
import GravityMap from "./GravityMap";
import ProjectCard from "./ProjectCard";
import styles from "./gravity-map.module.css";

interface FilterBarProps {
  /** Ranked order (src/lib/ranking.ts). Private entries are dropped here as well as on the server. */
  projects: EnrichedProject[];
  /** Private and client projects: counted, never named (plan R11). */
  privateCount?: number;
}

type StatusId = "all" | "live" | "released" | "experiment";
type RegistryView = "list" | "map";

interface RegistryFilters {
  group: CapabilityId | "all";
  status: StatusId;
  query: string;
}

const DEFAULT_FILTERS: RegistryFilters = { group: "all", status: "all", query: "" };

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

function isStatusId(value: string | null): value is StatusId {
  return STATUSES.some((status) => status.key === value);
}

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
  return [p.displayName, p.tagline, p.description, p.outcome ?? "", ...p.techStack].some((text) =>
    text.toLowerCase().includes(q)
  );
}

/** Tier A and B get a dense shipped-work row; tier C and untiered entries stay in the disclosure. */
const isStrong = (p: EnrichedProject) =>
  p.showcaseCard?.tier === "A" || p.showcaseCard?.tier === "B";

/**
 * Read the shareable registry state. Invalid filter values fall back to the
 * complete public registry instead of leaving an empty, unexplained view.
 */
function readUrlFilters(): { filters: RegistryFilters; canonicalize: boolean } {
  const params = new URLSearchParams(window.location.search);
  const rawGroup = params.get("group");
  const rawStatus = params.get("status");
  const group = isCapabilityId(rawGroup) ? rawGroup : "all";
  const status = isStatusId(rawStatus) ? rawStatus : "all";
  const filters: RegistryFilters = { group, status, query: params.get("q") ?? "" };
  const canonicalize =
    (rawGroup !== null && rawGroup !== group) ||
    (rawStatus !== null && rawStatus !== status);
  return { filters, canonicalize };
}

/** Keep the URL in the frozen group, status, q order while preserving unrelated params. */
function writeUrlFilters(filters: RegistryFilters, mode: "push" | "replace") {
  const url = new URL(window.location.href);
  url.searchParams.delete("group");
  url.searchParams.delete("status");
  url.searchParams.delete("q");
  if (filters.group !== "all") url.searchParams.set("group", filters.group);
  if (filters.status !== "all") url.searchParams.set("status", filters.status);
  const query = filters.query.trim();
  if (query) url.searchParams.set("q", query);
  if (mode === "push") window.history.pushState(null, "", url);
  else window.history.replaceState(null, "", url);
}

function DenseProjectRow({ project }: { project: EnrichedProject }) {
  const capability = isCapabilityId(project.capability)
    ? capabilityMeta[project.capability].label
    : project.category;
  const archiveEvent = isShowcaseEligible(project.slug) ? "survey-file-open" : undefined;
  return (
    <li className="catalog-small__row" data-dense-project={project.slug}>
      <Link
        href={`/projects/${project.slug}`}
        prefetch={false}
        data-umami-event={archiveEvent}
        data-umami-event-slug={archiveEvent ? project.slug : undefined}
        data-umami-event-kind={archiveEvent ? "dossier" : undefined}
      >
        {project.displayName}
      </Link>
      <span className="catalog-small__tagline">{project.outcome ?? project.tagline}</span>
      {capability && <span className="catalog-small__group">{capability}</span>}
    </li>
  );
}

function DenseProjectRows({ projects }: { projects: EnrichedProject[] }) {
  return (
    <ul className="catalog-small__list">
      {projects.map((project) => (
        <DenseProjectRow key={project.slug} project={project} />
      ))}
    </ul>
  );
}

/**
 * The archive on /projects: search, capability and status filters over every
 * public listed project, in ranking order. Unfiltered, the flagships lead.
 */
export default function FilterBar({ projects, privateCount = 0 }: FilterBarProps) {
  const [filters, setFilters] = useState<RegistryFilters>(DEFAULT_FILTERS);
  const [view, setView] = useState<RegistryView>("list");
  const filtersRef = useRef(filters);

  // The query string only exists in the browser. Restore it after hydration,
  // then keep every discrete filter change in history for back/forward.
  useEffect(() => {
    /* eslint-disable react-hooks/set-state-in-effect -- URL state is external browser state. */
    const initial = readUrlFilters();
    filtersRef.current = initial.filters;
    setFilters(initial.filters);
    if (initial.canonicalize) writeUrlFilters(initial.filters, "replace");

    const onPopState = () => {
      const next = readUrlFilters();
      filtersRef.current = next.filters;
      setFilters(next.filters);
      if (next.canonicalize) writeUrlFilters(next.filters, "replace");
    };
    const onGroup = (event: Event) => {
      const id = (event as CustomEvent<string>).detail;
      if (!isCapabilityId(id)) return;
      const next = { ...filtersRef.current, group: id };
      filtersRef.current = next;
      setFilters(next);
      setView("list");
      writeUrlFilters(next, "push");
    };
    window.addEventListener("popstate", onPopState);
    window.addEventListener(GROUP_EVENT, onGroup);
    return () => {
      window.removeEventListener("popstate", onPopState);
      window.removeEventListener(GROUP_EVENT, onGroup);
    };
    /* eslint-enable react-hooks/set-state-in-effect */
  }, []);

  // Tell the gravity map which group is showing so it can mark it.
  useEffect(() => {
    window.dispatchEvent(new CustomEvent(GROUP_ACTIVE_EVENT, { detail: filters.group }));
  }, [filters.group]);

  const visible = useMemo(() => projects.filter((p) => !p.private), [projects]);
  const mapProjects = useMemo(() => toGravityInput(visible), [visible]);
  const q = filters.query.trim().toLowerCase();
  const filtering = filters.group !== "all" || filters.status !== "all" || q !== "";
  const filtered = visible.filter(
    (p) =>
      (filters.group === "all" || p.capability === filters.group) &&
      matchesStatus(p, filters.status) &&
      matchesQuery(p, q)
  );
  const flagships = filtering ? [] : leadProjects(filtered);
  const rest = filtering ? [] : restProjects(filtered);
  const strong = rest.filter(isStrong);
  const small = rest.filter((p) => !isStrong(p));
  const privateTotal = Math.max(0, privateCount);

  const commit = (
    patch: Partial<RegistryFilters>,
    options: { history?: "push" | "replace"; revealList?: boolean } = {}
  ) => {
    const next = { ...filtersRef.current, ...patch };
    filtersRef.current = next;
    setFilters(next);
    if (options.revealList !== false) setView("list");
    writeUrlFilters(next, options.history ?? "push");
  };

  const clear = () => {
    filtersRef.current = DEFAULT_FILTERS;
    setFilters(DEFAULT_FILTERS);
    setView("list");
    writeUrlFilters(DEFAULT_FILTERS, "push");
  };

  return (
    <div className="catalog-panel" id="project-catalog">
      <div className={`catalog-toolbar catalog-toolbar--stacked ${styles.stickyFilters}`}>
        <div className={styles.viewBar}>
          <div className="catalog-view-toggle" role="group" aria-label="Project view">
            <button
              id="catalog-view-list"
              type="button"
              aria-pressed={view === "list"}
              onClick={() => setView("list")}
              className={`catalog-view-toggle__btn${view === "list" ? " catalog-view-toggle__btn--active" : ""}`}
            >
              List
            </button>
            <button
              id="catalog-view-map"
              type="button"
              aria-pressed={view === "map"}
              onClick={() => setView("map")}
              className={`catalog-view-toggle__btn${view === "map" ? " catalog-view-toggle__btn--active" : ""}`}
            >
              Map
            </button>
          </div>
        </div>

        <label className="catalog-search">
          <span className="sr-only">Search projects</span>
          <input
            type="search"
            value={filters.query}
            onChange={(e) => commit({ query: e.target.value }, { history: "replace" })}
            placeholder="Search name, tagline, description, outcome or stack"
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
              const active = filters.group === cat.key;
              return (
                <button
                  key={cat.key}
                  type="button"
                  aria-pressed={active}
                  id={`catalog-filter-${cat.key}`}
                  onClick={() => commit({ group: cat.key })}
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
              const active = filters.status === s.key;
              return (
                <button
                  key={s.key}
                  type="button"
                  aria-pressed={active}
                  id={`catalog-status-${s.key}`}
                  onClick={() => commit({ status: s.key })}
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

      {view === "map" ? (
        <section className={styles.registryMap} aria-label="Project capability map">
          <GravityMap projects={mapProjects} activeGroup={filters.group} />
        </section>
      ) : (
        <>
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
          ) : filtering ? (
            <section aria-label="Filtered projects">
              <h2 className="sr-only">Filtered projects</h2>
              <DenseProjectRows projects={filtered} />
            </section>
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
                    More shipped work
                  </h2>
                  <DenseProjectRows projects={strong} />
                </section>
              )}
              {small.length > 0 && (
                <details className="catalog-small">
                  <summary className="catalog-small__summary">
                    Smaller tools, plugins and experiments ({small.length})
                  </summary>
                  <DenseProjectRows projects={small} />
                </details>
              )}
            </>
          )}
        </>
      )}

      {privateTotal > 0 && (
        <p className="catalog-private">
          Plus {privateTotal} private and client projects, details on request.
        </p>
      )}
    </div>
  );
}