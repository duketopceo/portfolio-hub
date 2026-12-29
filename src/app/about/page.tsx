import Link from "next/link";
import {
  ContactClose,
  PageHeader,
  PageShell,
} from "@/components/design";
import { ContributionsSection } from "@/components/about/ContributionsSection";
import { NowSection } from "@/components/about/NowSection";
import { WorkingPrinciples } from "@/components/about/WorkingPrinciples";
import { basics } from "@/data/resume";
import { GITHUB_URL, SHOW_URL } from "@/data/site-nav";
import { getUpstreamContributions } from "@/lib/upstream";

export const revalidate = 3600;

export const metadata = {
  title: "About",
  description:
    "Luke Kimball — OpenRouter-native systems builder in Provo, UT. Bio, what I'm working on now, and open-source contributions.",
};

export default async function AboutPage() {
  const { city, region } = basics.location;
  const contributions = await getUpstreamContributions();

  return (
    <PageShell measure="readable">
      <PageHeader
        eyebrow="About"
        title="Luke Kimball"
        lede={`${basics.label} · ${city}, ${region}`}
      />

      <div className="cosmic-readable ds-stack ds-stack--tight">
        <p>
          I build evals, retrieval and agent runtimes, and I measure them on
          cost and quality.
        </p>

        <p>
          I build systems that compound — agent harnesses, knowledge layers,
          production platforms, and the honest ops story around them. Routing
          goes through OpenRouter and real APIs; I am not running a home GPU
          cluster or self-hosted inference farm.
        </p>

        <p>
          By day I am an IT Support and Data Specialist at{" "}
          <strong style={{ color: "var(--color-text)", fontWeight: 500 }}>
            Bartlett Roofing
          </strong>{" "}
          — a ~200-person organization, not a portfolio of 200 projects. The
          work on this site is personal engineering under{" "}
          <a
            href={GITHUB_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="detail-nav-link"
          >
            duketopceo
          </a>
          .
        </p>
      </div>

      <WorkingPrinciples />

      <NowSection />

      <ContributionsSection data={contributions} />

      <ContactClose
        eyebrow="Contact"
        title="Where to go next"
        actions={
          <>
            <Link href="/projects" className="detail-cta">
              Work →
            </Link>
            <Link
              href="/resume"
              className="detail-cta detail-cta--secondary"
            >
              Résumé →
            </Link>
            <Link
              href="/hire"
              className="detail-cta detail-cta--secondary"
            >
              Hire →
            </Link>
            <Link
              href="/hire#contact"
              className="detail-cta detail-cta--secondary"
            >
              Contact →
            </Link>
            <a
              href={GITHUB_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="detail-cta detail-cta--secondary"
            >
              GitHub ↗
            </a>
            <a
              href="https://linkedin.com/in/lukekimball2789"
              target="_blank"
              rel="noopener noreferrer"
              className="detail-cta detail-cta--secondary"
            >
              LinkedIn ↗
            </a>
            <a
              href={SHOW_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="detail-cta detail-cta--secondary"
            >
              The Show ↗
            </a>
          </>
        }
      >
        Follow the evidence path: registry, dossier, mission briefing, then
        contact.
      </ContactClose>
    </PageShell>
  );
}
