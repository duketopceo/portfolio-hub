import { describe, expect, it } from "vitest";
import Link from "next/link";
import { renderToStaticMarkup } from "react-dom/server";
import {
  ActionRow,
  ActivityLedger,
  ContactClose,
  EvidencePanel,
  EvidenceTable,
  MarginRail,
  MediaFrame,
  MetricRow,
  PageHeader,
  PageShell,
  ProjectRow,
  SectionHeading,
  StatusMark,
  SurveyPlate,
  TransmissionClose,
} from ".";
import type { SignalSummary } from "@/lib/signal-summary";

const measured = {
  label: "Pass rate",
  value: "9 of 10",
  method: "Ten runs of one orchestrator and worker pairing.",
  source: "Orchestral run group positioning-2026-11-10",
  measuredOn: "2026-11-10",
};

function activitySummary(): SignalSummary {
  return {
    rows: [
      {
        slug: "orchestral",
        displayName: "Orchestral",
        private: false,
        href: "/projects/orchestral",
        state: "moving",
        heat: [],
        counts7: { commits: 2, merged: 0, opened: 1, releases: 0, issues: 0 },
        events7: 3,
        events30: 3,
        lastKind: "commit",
        lastAt: "2026-12-28T12:00:00.000Z",
        lastLine: "Commits pushed",
        lastAgeDays: 1,
      },
    ],
    movingCount: 1,
    hiddenMovingCount: 0,
    moreHref: "/projects",
    totalCount: 1,
    events7: 3,
    fetchedAt: "2026-12-29T01:00:00.000Z",
    source: "github",
  };
}

describe("design primitives", () => {
  it("renders the shared page shell and one h1 header without decorative metadata", () => {
    const html = renderToStaticMarkup(
      <PageShell measure="readable" aria-label="Readable page">
        <PageHeader
          eyebrow="Transmission"
          title="Open channel"
          lede="One clear contact path."
        />
      </PageShell>,
    );

    expect(html).toContain("ds-page--readable");
    expect(html).toContain('aria-label="Readable page"');
    expect(html).toContain("<h1");
    expect(html.match(/<h1/g)).toHaveLength(1);
    expect(html).toContain("Open channel");
    expect(html).not.toContain("ds-margin");
    expect(html).not.toContain("CI / FILE");
  });

  it("renders section headings with explicit hierarchy and no decorative defaults", () => {
    const html = renderToStaticMarkup(
      <SectionHeading
        id="survey-heading"
        level={3}
        eyebrow="Sector"
        title="Survey"
        description="One measured section."
      />,
    );

    expect(html).toContain('<h3 id="survey-heading"');
    expect(html).toContain("One measured section.");
    expect(html).not.toContain("ds-margin");
  });

  it("renders evidence rows as a valid description list with disclosures", () => {
    const html = renderToStaticMarkup(
      <EvidencePanel title="Proof" labelledBy="proof-heading">
        <EvidenceTable records={[measured]} />
      </EvidencePanel>,
    );

    expect(html).toContain("ds-evidence");
    expect(html).toContain('aria-labelledby="proof-heading"');
    expect(html).toContain('<h2 id="proof-heading"');
    expect(html).toContain('<dl class="ds-evidence-table"');
    expect(html).toContain("<dt");
    expect(html).toContain("<dd");
    expect(html).toContain("<details");
    expect(html).toContain(measured.method);
    expect(html).toContain(measured.source);
    expect(html).toContain("2026-11-10");
  });

  it("renders no evidence placeholder when there are no records", () => {
    expect(renderToStaticMarkup(<EvidenceTable records={[]} />)).toBe("");
  });

  it("keeps the original metric row and close semantics while exposing new tones", () => {
    const html = renderToStaticMarkup(
      <TransmissionClose title="Next step" actions={<a href="/contact">Contact</a>}>
        <dl>
          <MetricRow label="Owned" value="Architecture and delivery" />
        </dl>
        <StatusMark tone="live">Live</StatusMark>
        <StatusMark tone="neutral">Case study</StatusMark>
      </TransmissionClose>,
    );

    expect(html).toContain("ds-transmission-close");
    expect(html).toContain("ds-status-mark--live");
    expect(html).toContain("ds-status-mark--neutral");
    expect(html).toContain("href=\"/contact\"");
  });

  it("renders shared rail, section, media, and action primitives", () => {
    const html = renderToStaticMarkup(
      <SurveyPlate raised>
        <SectionHeading eyebrow="Sector" title="Survey" />
        <MediaFrame caption="Telemetry capture">
          <div>Survey chart</div>
        </MediaFrame>
        <ActionRow>
          <Link href="/projects">Open registry</Link>
        </ActionRow>
        <MarginRail items={["Registry", { content: "Evidence", className: "hidden" }]} />
      </SurveyPlate>,
    );

    expect(html).toContain("ds-plate--raised");
    expect(html).toContain("aria-hidden=\"true\"");
    expect(html).toContain("ds-section__title");
    expect(html).toContain("<figure");
    expect(html).toContain("<figcaption");
    expect(html).toContain("ds-action-row");
    expect(html).toContain("class=\"hidden\"");
  });

  it("renders a ranked public project with real status, evidence, and destinations", () => {
    const html = renderToStaticMarkup(
      <ProjectRow
        rank={1}
        project={{
          slug: "argus",
          displayName: "Argus",
          private: false,
          outcome: "Vision review with reproducible evidence.",
          capability: "evals-routing",
          repoName: "argus",
          repoOwner: "duketopceo",
          liveUrl: "https://argus.example.com",
          measured: [measured],
        }}
      />,
    );

    expect(html).toContain("ds-project-row");
    expect(html).toContain("Argus");
    expect(html).toContain("Vision review with reproducible evidence.");
    expect(html).toContain("Evals &amp; routing");
    expect(html).toContain("ds-status-mark--live");
    expect(html).toContain('href="/projects/argus"');
    expect(html).toContain('href="https://github.com/duketopceo/argus"');
    expect(html).toContain('href="https://argus.example.com"');
    expect(html).toContain("Pass rate");
    expect(html).not.toContain("project-row-open");
    expect(html).not.toContain("project-row-source");
    expect(html).not.toContain("project-row-live");
  });

  it("omits evidence placeholders and repository actions for an unmeasured private project", () => {
    const html = renderToStaticMarkup(
      <ProjectRow
        rank={2}
        project={{
          slug: "private-demo",
          displayName: "Private Demo",
          private: true,
          outcome: "A publish-safe outcome.",
          repoName: "secret-repository",
          repoOwner: "duketopceo",
          githubUrl: "https://github.com/duketopceo/secret-repository",
          liveUrl: "https://secret.example.com",
          measured: [],
        }}
      />,
    );

    expect(html).toContain("Private source");
    expect(html).toContain('href="/projects/private-demo"');
    expect(html).not.toContain("github.com");
    expect(html).not.toContain("secret-repository");
    expect(html).not.toContain("secret.example.com");
    expect(html).not.toContain("N/A");
    expect(html).not.toContain("ds-metric-row");
    expect(html.match(/<a\s/g)).toHaveLength(1);
  });

  it("renders ContactClose with a labelled heading and real actions", () => {
    const html = renderToStaticMarkup(
      <ContactClose
        id="contact-close"
        eyebrow="Contact"
        title="Bring the role, problem, and timeline"
        actions={<a href="mailto:hello@luke-the-duke.com">Email Luke</a>}
      >
        <p>One clear message is enough.</p>
      </ContactClose>,
    );

    expect(html).toContain('id="contact-close"');
    expect(html).toContain("ds-contact-close");
    expect(html).toContain("aria-labelledby=");
    expect(html).toContain("<h2");
    expect(html).toContain("mailto:hello@luke-the-duke.com");
  });

  it("renders an activity summary inside the design vocabulary", () => {
    const html = renderToStaticMarkup(<ActivityLedger summary={activitySummary()} />);

    expect(html).toContain("ds-activity-ledger");
    expect(html).toContain("Orchestral");
    expect(html).toContain("Commits pushed");
    expect(html).toContain("2026-12-29");
  });
});
