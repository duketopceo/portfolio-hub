"use client";

import Link from "next/link";
import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { CAPABILITY_IDS, capabilityMeta, type CapabilityId } from "@/data/capability-meta";
import { ActionRow } from "@/components/design";
import { useMediaQuery } from "@/lib/use-media-query";
import type {
  SphereAction,
  SphereProject,
  SphereScope,
} from "@/lib/sphere-projects";
import {
  hitRadiusForRenderedSize,
  latitudeLine,
  layoutSphere,
  meridianLine,
  projectPoint,
  wirePaths,
} from "@/lib/sphere-layout";

const SIZE = 400;
const C = SIZE / 2;
const R = 176;
/** Radians per second: a full turn in about two minutes. */
const SPIN = (2 * Math.PI) / 120;
const START_PHI = (-24 * Math.PI) / 180;
const LATITUDES = [-60, -30, 0, 30, 60].map((d) => (d * Math.PI) / 180);
/** Every 24 degrees (decorative; sector edges are 360 / group count apart). */
const MERIDIANS = Array.from({ length: 15 }, (_, i) => (i * 24 * Math.PI) / 180);
const EDGE_MERIDIANS = new Set([0, 3, 6, 9, 12]);

/**
 * A quiet wireframe sphere of every listed project: one longitude sector per
 * capability group, one small dot per project. Plain SVG (KTD3), turned slowly
 * unless reduced motion is on. Every dot is a link; the grouped list below the
 * legend names the same projects for keyboard and screen-reader use.
 */
export default function ProjectSphere({
  projects,
  variant = "full",
  scope,
}: {
  projects: readonly SphereProject[];
  /** `compact` shrinks the sphere for home and hides the visible list. */
  variant?: "full" | "compact";
  /** Render-time scope counts for the sphere and the public Work index. */
  scope?: SphereScope;
}) {
  const dots = useMemo(() => layoutSphere(projects, CAPABILITY_IDS), [projects]);
  const [phi, setPhi] = useState(START_PHI);
  const [active, setActive] = useState<string | null>(null);
  // Persistent selection is separate from the transient hover/focus label.
  const [selectedSlug, setSelectedSlug] = useState<string | null>(null);
  const [capabilityFilter, setCapabilityFilter] =
    useState<CapabilityId | null>(null);
  const [listOpen, setListOpen] = useState(false);
  const [userPaused, setUserPaused] = useState(false);
  const [renderedSize, setRenderedSize] = useState(0);
  const hovering = useRef(false);
  const activeRef = useRef<string | null>(null);
  // Touch only: the dot a first tap has named; a second tap on it opens the dossier.
  const armedSlug = useRef<string | null>(null);
  const figureRef = useRef<HTMLElement | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const inView = useRef(true);
  // Server value true: the markup never assumes motion; the client reads the real setting.
  const reduceMotion = useMediaQuery("(prefers-reduced-motion: reduce)", true);
  const coarsePointer = useMediaQuery("(pointer: coarse)");

  useEffect(() => {
    activeRef.current = active;
  }, [active]);

  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    const measure = () => {
      const rect = svg.getBoundingClientRect();
      setRenderedSize(Math.min(rect.width, rect.height));
    };
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(svg);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const figure = figureRef.current;
    if (!figure || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(([entry]) => {
      inView.current = entry.isIntersecting;
    });
    observer.observe(figure);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (reduceMotion || userPaused) return;
    let raf = 0;
    let last = performance.now();
    let lastPaint = last;
    const tick = (now: number) => {
      const dt = (now - last) / 1000;
      last = now;
      const paused = hovering.current || activeRef.current !== null || document.hidden || !inView.current;
      // Paint at about 30 frames per second; the sphere is slow and small.
      if (!paused && now - lastPaint >= 33) {
        lastPaint = now;
        setPhi((p) => p + SPIN * Math.min(dt, 0.25));
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [reduceMotion, userPaused]);

  const wires = useMemo(
    () => [
      ...LATITUDES.map((lat) => ({ points: latitudeLine(lat), edge: false })),
      ...MERIDIANS.map((lon, i) => ({ points: meridianLine(lon), edge: EDGE_MERIDIANS.has(i) })),
    ],
    []
  );

  const placed = dots
    .map((d) => ({ d, q: projectPoint(d, phi) }))
    .sort((a, b) => a.q.z - b.q.z);
  const activeDot = placed.find((p) => p.d.slug === active) ?? null;

  const groups = useMemo(
    () =>
      CAPABILITY_IDS.map((id) => ({
        id,
        meta: capabilityMeta[id],
        members: projects.filter((p) => p.capability === id).sort((a, b) => a.rank - b.rank),
      })),
    [projects]
  );
  const selectedProject =
    projects.find((project) => project.slug === selectedSlug) ?? null;
  const selectProject = (slug: string) => {
    setActive(slug);
    setSelectedSlug(slug);
  };
  const toggleCapability = useCallback(
    (id: CapabilityId) => {
      const next = capabilityFilter === id ? null : id;
      setCapabilityFilter(next);
      if (next !== null) {
        setListOpen(true);
        if (selectedProject && selectedProject.capability !== next) {
          setSelectedSlug(null);
          setActive((current) =>
            current === selectedProject.slug ? null : current
          );
        }
      }
    },
    [capabilityFilter, selectedProject]
  );

  return (
    <figure ref={figureRef} className={`project-sphere project-sphere--${variant}`}>
      <svg
        ref={svgRef}
        className="project-sphere__svg"
        viewBox={`0 0 ${SIZE} ${SIZE}`}
        role="group"
        aria-label="Map of projects by capability. Each dot opens a project."
        onPointerEnter={(e) => {
          if (e.pointerType === "mouse") hovering.current = true;
        }}
        onPointerLeave={(e) => {
          // Touch lifts fire pointerleave before click; only a mouse leaving clears the label.
          if (e.pointerType !== "mouse") return;
          hovering.current = false;
          setActive(null);
        }}
        onPointerDown={(e) => {
          // A touch outside every dot disarms the two-tap flow.
          if (e.pointerType !== "mouse" && !(e.target as Element).closest("a")) {
            armedSlug.current = null;
            setActive(null);
          }
        }}
      >
        <circle className="project-sphere__backing" cx={C} cy={C} r={R} aria-hidden="true" />
        <circle className="project-sphere__limb" cx={C} cy={C} r={R} />
        <g aria-hidden="true">
          {wires.map((w, i) => {
            const { front, back } = wirePaths(w.points, phi, R, C, C);
            return (
              <g key={i}>
                <path
                  className={`project-sphere__wire project-sphere__wire--back${w.edge ? " project-sphere__wire--edge" : ""}`}
                  d={back}
                />
                <path
                  className={`project-sphere__wire${w.edge ? " project-sphere__wire--edge" : ""}`}
                  d={front}
                />
              </g>
            );
          })}
        </g>
        {placed.map(({ d, q }) => {
          const meta = capabilityMeta[d.capability as CapabilityId];
          const front = q.z >= 0;
          const filtered =
            capabilityFilter !== null && d.capability !== capabilityFilter;
          // Rounded so server and browser Math.sin/cos agree on the markup.
          const px = Number((C + R * q.x).toFixed(1));
          const py = Number((C + R * q.y).toFixed(1));
          const radius = d.lead ? 5.2 : 3.4;
          return (
            <Link
              key={d.slug}
              href={`/projects/${d.slug}`}
              prefetch={false}
              className="project-sphere__dot"
              aria-label={`${d.name}, ${meta.label}`}
              aria-hidden={filtered ? true : undefined}
              tabIndex={filtered ? -1 : undefined}
              data-capability={d.capability}
              data-filtered={filtered ? "true" : "false"}
              data-umami-event="sphere-dot-open"
              data-umami-event-slug={d.slug}
              onFocus={() => selectProject(d.slug)}
              onBlur={() => setActive((a) => (a === d.slug ? null : a))}
              onPointerEnter={(e) => {
                if (e.pointerType === "mouse") selectProject(d.slug);
              }}
              onClick={(e) => {
                // On touch the first tap names the dot; the second opens it.
                if (coarsePointer && armedSlug.current !== d.slug) {
                  e.preventDefault();
                  armedSlug.current = d.slug;
                  selectProject(d.slug);
                }
              }}
            >
              <circle
                className="project-sphere__hit"
                cx={px}
                cy={py}
                r={hitRadiusForRenderedSize(renderedSize, SIZE)}
              />
              <circle
                className="project-sphere__point"
                cx={px}
                cy={py}
                r={radius}
                fill={meta.color}
                opacity={front ? 1 : 0.32}
              />
            </Link>
          );
        })}
        {activeDot && <SphereLabel x={C + R * activeDot.q.x} y={C + R * activeDot.q.y} text={activeDot.d.name} />}
      </svg>

      {variant === "full" && <SelectedPanel project={selectedProject} />}

      <figcaption className="project-sphere__caption">
        {variant === "full" && (
          <div className="project-sphere__toolbar">
            <button
              type="button"
              className="project-sphere__motion"
              aria-pressed={userPaused}
              disabled={reduceMotion}
              onClick={() => setUserPaused((paused) => !paused)}
            >
              {reduceMotion
                ? "Motion off"
                : userPaused
                  ? "Play motion"
                  : "Pause motion"}
            </button>
          </div>
        )}
        {scope && variant === "full" && (
          <div className="project-sphere__scope">
            <p>Sphere scope: {scope.sphereCount} listed projects</p>
            <p>Work scope: {scope.publicCount} public projects</p>
            <p>
              The sphere includes private-source case studies; Work lists public
              projects only.
            </p>
          </div>
        )}
        <Legend
          groups={groups}
          activeCapability={capabilityFilter}
          onToggle={toggleCapability}
        />
        <GroupedList
          groups={groups}
          variant={variant}
          activeCapability={capabilityFilter}
          open={listOpen}
          onOpenChange={setListOpen}
        />
      </figcaption>
    </figure>
  );
}

const SelectedPanel = memo(function SelectedPanel({
  project,
}: {
  project: SphereProject | null;
}) {
  if (!project) {
    return (
      <aside
        className="project-sphere__panel project-sphere__panel--empty"
        aria-label="Selected project"
        aria-live="polite"
      >
        <p className="project-sphere__panel-title">No project selected</p>
        <p className="project-sphere__panel-empty-copy">
          Focus, hover, or tap a dot to see its outcome and actions.
        </p>
      </aside>
    );
  }

  return (
    <aside
      className="project-sphere__panel"
      aria-label="Selected project"
      aria-live="polite"
    >
      <p className="project-sphere__panel-capability">
        {capabilityMeta[project.capability].label}
      </p>
      <h3 className="project-sphere__panel-title">{project.name}</h3>
      <p className="project-sphere__panel-outcome">{project.outcome}</p>
      <ActionRow className="project-sphere__panel-actions">
        {project.actions.map((action) => (
          <SphereActionLink key={`${action.kind}:${action.href}`} action={action} />
        ))}
      </ActionRow>
    </aside>
  );
});

function SphereActionLink({ action }: { action: SphereAction }) {
  const external = !action.href.startsWith("/");
  if (external) {
    return (
      <a
        href={action.href}
        className="project-sphere__action"
        target="_blank"
        rel="noopener noreferrer"
      >
        {action.label}
      </a>
    );
  }
  return (
    <Link href={action.href} className="project-sphere__action">
      {action.label}
    </Link>
  );
}

function SphereLabel({ x, y, text }: { x: number; y: number; text: string }) {
  const width = Math.max(40, text.length * 6.6 + 14);
  const left = x > C;
  const lx = left ? x - 10 - width : x + 10;
  return (
    <g className="project-sphere__label" pointerEvents="none" aria-hidden="true">
      <rect x={lx} y={y - 11} width={width} height={22} rx={3} />
      <text x={lx + width / 2} y={y + 4} textAnchor="middle">
        {text}
      </text>
    </g>
  );
}

type Group = {
  id: CapabilityId;
  meta: { label: string; color: string };
  members: readonly SphereProject[];
};

/** Stable between frames unless the filter changes, so rotation skips it. */
const Legend = memo(function Legend({
  groups,
  activeCapability,
  onToggle,
}: {
  groups: readonly Group[];
  activeCapability: CapabilityId | null;
  onToggle: (id: CapabilityId) => void;
}) {
  return (
    <ul className="project-sphere__legend" aria-label="Capability groups">
      {groups.map(({ id, meta, members }) => (
        <li key={id} className="project-sphere__legend-item">
          <button
            type="button"
            className="project-sphere__legend-button"
            data-capability={id}
            aria-pressed={activeCapability === id}
            aria-controls={`sphere-group-${id}`}
            onClick={() => onToggle(id)}
          >
            <span
              className="project-sphere__swatch"
              style={{ background: meta.color }}
              aria-hidden="true"
            />
            <span className="project-sphere__legend-label">{meta.label}</span>
            <span className="project-sphere__legend-count">{members.length}</span>
          </button>
        </li>
      ))}
    </ul>
  );
});

const GroupedList = memo(function GroupedList({
  groups,
  variant,
  activeCapability,
  open,
  onOpenChange,
}: {
  groups: readonly Group[];
  variant: "full" | "compact";
  activeCapability: CapabilityId | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const body = (
    <div className="project-sphere__list">
      {groups.map(({ id, meta, members }) => (
        <section
          key={id}
          id={`sphere-group-${id}`}
          data-capability={id}
          aria-labelledby={`sphere-list-${variant}-${id}`}
          hidden={activeCapability !== null && activeCapability !== id}
        >
          <h3 id={`sphere-list-${variant}-${id}`}>{meta.label}</h3>
          <ul>
            {members.map((p) => (
              <li key={p.slug}>
                <Link
                  href={`/projects/${p.slug}`}
                  prefetch={false}
                  // The compact list is read by screen readers only; the dots are the keyboard path.
                  tabIndex={variant === "compact" ? -1 : undefined}
                >
                  {p.name}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
  if (variant === "compact") {
    return <div className="sr-only">{body}</div>;
  }
  return (
    <details
      className="project-sphere__details"
      open={open}
      onToggle={(event) => onOpenChange(event.currentTarget.open)}
    >
      <summary>All projects by capability</summary>
      {body}
    </details>
  );
});
