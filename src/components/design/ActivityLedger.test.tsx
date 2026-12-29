import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import Link from "next/link";
import { renderToStaticMarkup } from "react-dom/server";
import type { SignalRow, SignalSummary } from "@/lib/signal-summary";
import { ActivityLedger } from "./ActivityLedger";

function row(index: number, overrides: Partial<SignalRow> = {}): SignalRow {
  return {
    slug: `project-${index}`,
    displayName: `Project ${index}`,
    private: false,
    href: `/projects/project-${index}`,
    state: "moving",
    heat: [],
    counts7: { commits: 1, merged: 0, opened: 0, releases: 0, issues: 0 },
    events7: index + 1,
    events30: index + 1,
    lastKind: "commit",
    lastAt: "2026-12-28T12:00:00.000Z",
    lastLine: "Commits pushed",
    lastAgeDays: 1,
    ...overrides,
  };
}

function summary(rows: SignalRow[]): SignalSummary {
  return {
    rows,
    movingCount: rows.filter((item) => item.state === "moving").length,
    hiddenMovingCount: Math.max(0, rows.length - 5),
    moreHref: "/projects",
    totalCount: 36,
    events7: rows.reduce((total, item) => total + item.events7, 0),
    fetchedAt: "2026-12-29T01:00:00.000Z",
    source: "github",
  };
}

describe("ActivityLedger", () => {
  it("renders at most five public moving projects and no private activity", () => {
    const rows = [
      row(1),
      row(2),
      row(3),
      row(4),
      row(5),
      row(6, {
        slug: "private-project",
        displayName: "Private Repository",
        private: true,
        href: "/projects",
        lastLine: "Commits pushed",
      }),
      row(7),
    ];
    const html = renderToStaticMarkup(<ActivityLedger summary={summary(rows)} />);

    expect(html.match(/<li/g)).toHaveLength(5);
    expect(html).toContain("Project 1");
    expect(html).toContain("Project 5");
    expect(html).not.toContain("Project 6");
    expect(html).not.toContain("Private Repository");
    expect(html).toContain('data-umami-event="signal-project"');
    expect(html).toContain('data-umami-event-state="moving"');
    expect(html).toContain('data-umami-event="signal-more-moving"');
    expect(html).not.toContain('data-umami-event="activity-project"');
    expect(html).not.toContain('data-umami-event="activity-more"');
    expect(html).toContain('href="/projects"');
    expect(html).not.toContain("36");
  });

  it("honors a smaller explicit limit without exceeding five", () => {
    const rows = Array.from({ length: 8 }, (_, index) => row(index + 1));

    expect(
      renderToStaticMarkup(
        <ActivityLedger summary={summary(rows)} maxItems={3} />,
      ).match(/<li/g),
    ).toHaveLength(3);
    expect(
      renderToStaticMarkup(
        <ActivityLedger summary={summary(rows)} maxItems={20} />,
      ).match(/<li/g),
    ).toHaveLength(5);
  });

  it("renders a curated fallback instead of private rows when activity is empty", () => {
    const privateRow = row(1, {
      slug: "private-project",
      displayName: "Private Repository",
      private: true,
    });
    const empty = { ...summary([privateRow]), source: "empty" as const };
    const html = renderToStaticMarkup(<ActivityLedger summary={empty} />);

    expect(html).toContain("GitHub activity unavailable — curated dossiers below");
    expect(html).not.toContain("Private Repository");
    expect(html).not.toContain("<ol");
    expect(html).toContain("2026-12-29");
  });

  it("supports a caller-provided fallback and reports source and as-of date", () => {
    const empty = { ...summary([]), source: "empty" as const };
    const html = renderToStaticMarkup(
      <ActivityLedger
        summary={empty}
        fallback={<Link href="/projects">Browse curated work</Link>}
      />,
    );

    expect(html).toContain("Browse curated work");
    expect(html).toContain('href="/projects"');
    expect(html).toContain("Source:");
    expect(html).toContain('dateTime="2026-12-29T01:00:00.000Z"');
    expect(html).toContain("2026-12-29");
  });

  it("keeps project, more, and fallback links at least 45px wide", () => {
    const css = readFileSync("src/app/design-system/primitives.css", "utf8");
    const targetRule = css.match(
      /\.ds-activity-ledger__project,\s*\.ds-activity-ledger__more,\s*\.ds-activity-ledger__fallback a\s*\{([^}]*)\}/,
    );

    expect(targetRule, "shared ActivityLedger tap-target rule").not.toBeNull();
    expect(targetRule?.[1]).toMatch(/display:\s*inline-flex/);
    expect(targetRule?.[1]).toMatch(/align-items:\s*center/);
    expect(targetRule?.[1]).toMatch(/min-width:\s*2\.8125rem/);
    expect(targetRule?.[1]).toMatch(/min-height:\s*2\.75rem/);
  });
});
