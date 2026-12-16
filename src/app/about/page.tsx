import Link from "next/link";
import { PageHeader, PageShell, TransmissionClose } from "@/components/design";
import { NowSection } from "@/components/about/NowSection";
import { ContributionsSection } from "@/components/about/ContributionsSection";

export const revalidate = 3600;

export const metadata = {
  title: "About",
  description:
    "Luke Kimball — OpenRouter-native systems builder in Provo, UT. Bio, what I'm working on now, and open-source contributions.",
};

const navLinkClass = "detail-nav-link";

export default function AboutPage() {
  return (
    <PageShell>
      <PageHeader
        metadata={[
          { content: "CI / Operator file" },
          { content: "Provo, UT", className: "hidden sm:inline" },
          { content: "Sheet 05" },
        ]}
        eyebrow="Transmission"
        title="Luke Kimball"
        lede="OpenRouter-native systems builder · Provo, UT"
      />

      <div className="cosmic-readable ds-stack ds-stack--tight">
        <p style={{ color: "var(--color-text-muted)", lineHeight: 1.75 }}>
          I build systems that compound — agent harnesses, knowledge layers,
          production platforms, and the honest ops story around them. Routing
          goes through OpenRouter and real APIs; I am not running a home GPU
          cluster or self-hosted inference farm.
        </p>

        <p style={{ color: "var(--color-text-muted)", lineHeight: 1.75 }}>
          By day I am an IT Support and Data Specialist at{" "}
          <strong style={{ color: "var(--color-text)", fontWeight: 500 }}>
            Bartlett Roofing
          </strong>{" "}
          — a ~200-person organization, not a portfolio of 200 projects. The
          work on this site is personal engineering under{" "}
          <a
            href="https://github.com/duketopceo"
            target="_blank"
            rel="noopener noreferrer"
            className={navLinkClass}
          >
            duketopceo
          </a>
          .
        </p>

        <p style={{ color: "var(--color-text-muted)", lineHeight: 1.75 }}>
          <Link href="/" className={navLinkClass}>
            luke-the-duke.com
          </Link>{" "}
          is the public map, drawn in a deep-space theme called Cosmic
          Intelligence: four flagship projects, a dossier
          for every repo, and a live GitHub activity view — ingest the history,
          display it structured, not as a fake “last week only” strip.
        </p>
      </div>

      <NowSection />

      <ContributionsSection />

      <div className="cosmic-readable ds-stack ds-stack--tight">
        <TransmissionClose
          title="Where to go next"
          actions={
            <>
              <Link href="/projects" className={navLinkClass}>
                Work →
              </Link>
              <Link href="/resume" className={navLinkClass}>
                Résumé →
              </Link>
              <Link href="/hire" className={navLinkClass}>
                Hire →
              </Link>
              <Link href="/hire#contact" className={navLinkClass}>
                Contact →
              </Link>
              <a
                href="https://github.com/duketopceo"
                target="_blank"
                rel="noopener noreferrer"
                className={navLinkClass}
              >
                GitHub ↗
              </a>
              <a
                href="https://linkedin.com/in/lukekimball2789"
                target="_blank"
                rel="noopener noreferrer"
                className={navLinkClass}
              >
                LinkedIn ↗
              </a>
            </>
          }
        >
          Follow the evidence path: registry, dossier, mission briefing, then
          contact.
        </TransmissionClose>
      </div>
    </PageShell>
  );
}
