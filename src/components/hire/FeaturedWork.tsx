"use client";

import Link from "next/link";
import { useState } from "react";
import { ProjectRow } from "@/components/design";
import { mediaAsset, type ProjectConfig } from "@/lib/types";

const poster = (p: ProjectConfig) => mediaAsset(p.media.release)?.poster;

/** Four flagship proof rows for /hire. The poster/media is decorative; the
 *  row itself carries the source-derived outcome and any measured evidence. */
export function FeaturedWork({ projects }: { projects: ProjectConfig[] }) {
  const [failed, setFailed] = useState<ReadonlySet<string>>(new Set());
  return (
    <section
      className="hire-featured"
      aria-labelledby="hire-featured-title"
      data-umami-section="Featured work"
    >
      <h2 id="hire-featured-title" className="hire-featured__title">
        Featured work
      </h2>
      <ul className="hire-featured__list">
        {projects.map((p, index) => {
          const posterUrl = poster(p);
          return (
            <li key={p.slug} className="hire-featured__row">
              <Link
                href={`/projects/${p.slug}`}
                className="hire-featured__media-link"
                aria-label={`View ${p.displayName} case study`}
                data-umami-event="survey-file-open"
                data-umami-event-slug={p.slug}
                data-umami-event-source="hire"
              >
                {posterUrl && !failed.has(p.slug) ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={posterUrl}
                    alt=""
                    loading="lazy"
                    className="hire-featured__media"
                    onError={() =>
                      setFailed((prev) => new Set(prev).add(p.slug))
                    }
                  />
                ) : (
                  <span className="hire-featured__plate" aria-hidden="true">
                    {p.displayName}
                  </span>
                )}
              </Link>
              <div className="hire-featured__proof">
                <ProjectRow project={p} rank={index + 1} />
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
