import Link from "next/link";
import type { ReactNode } from "react";
import {
  formatAge,
  type SignalRow,
  type SignalSummary,
} from "@/lib/signal-summary";
import { cx } from "./cx";

const MAX_EVENTS = 5;
const DEFAULT_FALLBACK = "GitHub activity unavailable — curated dossiers below";

function asOfDate(value: string): string {
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return value.slice(0, 10);
  return parsed.toISOString().slice(0, 10);
}

function sourceLabel(source: SignalSummary["source"]): string {
  if (source === "fixture") return "Fixture data";
  if (source === "empty") return "Curated fallback";
  return "GitHub";
}

export function ActivityLedger({
  summary,
  maxItems = MAX_EVENTS,
  fallback = DEFAULT_FALLBACK,
  className,
}: {
  summary: SignalSummary;
  maxItems?: number;
  fallback?: ReactNode;
  className?: string;
}) {
  const limit = Math.min(
    MAX_EVENTS,
    Math.max(0, Math.floor(Number.isFinite(maxItems) ? maxItems : MAX_EVENTS)),
  );
  const moving = summary.rows.filter(
    (row: SignalRow) => !row.private && row.state === "moving",
  );
  const shown = moving.slice(0, limit);
  const hasMore =
    moving.length > shown.length ||
    (summary.hiddenMovingCount > 0 && shown.length > 0);

  return (
    <section
      className={cx("ds-activity-ledger", className)}
      aria-label="Recent activity"
    >
      {shown.length > 0 ? (
        <>
          <ol className="ds-activity-ledger__list">
            {shown.map((row) => (
              <li className="ds-activity-ledger__item" key={row.slug}>
                <div className="ds-activity-ledger__line">
                  <Link
                    href={row.href}
                    className="ds-activity-ledger__project"
                    data-umami-event="signal-project"
                    data-umami-event-slug={row.slug}
                    data-umami-event-state={row.state}
                  >
                    {row.displayName}
                  </Link>
                  {row.lastLine && (
                    <span className="ds-activity-ledger__event">
                      {row.lastLine}
                    </span>
                  )}
                </div>
                <span className="ds-activity-ledger__age">
                  {formatAge(row.lastAgeDays)}
                </span>
              </li>
            ))}
          </ol>
          {hasMore && (
            <Link
              href={summary.moreHref}
              className="ds-activity-ledger__more signal-more-moving"
              data-umami-event="signal-more-moving"
            >
              More work
            </Link>
          )}
        </>
      ) : (
        <div className="ds-activity-ledger__fallback">{fallback}</div>
      )}
      <p className="ds-activity-ledger__source">
        Source: {sourceLabel(summary.source)} · As of{" "}
        <time dateTime={summary.fetchedAt}>
          {asOfDate(summary.fetchedAt)}
        </time>
      </p>
    </section>
  );
}
