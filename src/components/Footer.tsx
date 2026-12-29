import Link from "next/link";
import { basics } from "@/data/resume";
import { GITHUB_URL, SHOW_URL } from "@/data/site-nav";

const LINKEDIN_URL = "https://linkedin.com/in/lukekimball2789";

export default function Footer() {
  return (
    <footer className="cosmic-footer">
      <div className="cosmic-page">
        <div className="cosmic-footer__shop">
          <div className="cosmic-footer__brand">
            <p className="cosmic-footer__brand-name">Luke Kimball</p>
            <p className="cosmic-footer__brand-tag">
              Applied AI engineer · luke-the-duke.com
            </p>
            <a
              href={`mailto:${basics.email}`}
              className="cosmic-footer__email"
              data-umami-event="contact-email"
              data-umami-event-source="contact"
            >
              {basics.email}
            </a>
          </div>

          <nav className="cosmic-footer__nav" aria-label="Site">
            <span className="cosmic-footer__group-label">Site</span>
            <Link href="/projects" className="cosmic-footer__nav-link">
              Work
            </Link>
            <Link href="/about" className="cosmic-footer__nav-link">
              About
            </Link>
            <Link href="/resume" className="cosmic-footer__nav-link">
              Résumé
            </Link>
            <Link href="/hire#contact" className="cosmic-footer__nav-link">
              Contact
            </Link>
            <a
              href={SHOW_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="cosmic-footer__nav-link"
            >
              The Show
            </a>
          </nav>

          <nav className="cosmic-footer__nav" aria-label="Identity">
            <span className="cosmic-footer__group-label">Identity</span>
            <a
              href={GITHUB_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="cosmic-footer__nav-link"
            >
              GitHub
            </a>
            <a
              href={LINKEDIN_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="cosmic-footer__nav-link"
            >
              LinkedIn
            </a>
          </nav>

          <nav
            className="cosmic-footer__nav"
            aria-label="Machine-readable formats"
          >
            <span className="cosmic-footer__group-label">Formats</span>
            <Link
              href="/resume"
              className="cosmic-footer__nav-link"
            >
              HTML
            </Link>
            <a
              href="/resume.json"
              className="cosmic-footer__nav-link"
              data-umami-event="resume-download"
              data-umami-event-format="json"
            >
              JSON
            </a>
            <a
              href="/resume.md"
              className="cosmic-footer__nav-link"
              data-umami-event="resume-download"
              data-umami-event-format="markdown"
            >
              Markdown
            </a>
            <a
              href="/resume.pdf"
              className="cosmic-footer__nav-link"
              target="_blank"
              rel="noopener noreferrer"
              data-umami-event="resume-download"
              data-umami-event-format="pdf"
            >
              PDF
            </a>
            <a
              href="/llms.txt"
              className="cosmic-footer__nav-link"
            >
              llms.txt
            </a>
          </nav>
        </div>

        <div className="cosmic-footer__bottom">
          <span>&copy; {new Date().getFullYear()} Luke Kimball</span>
          <span className="cosmic-footer__bottom-sep" aria-hidden="true">
            ·
          </span>
          <span>Next.js on Railway</span>
          <span className="cosmic-footer__bottom-sep" aria-hidden="true">
            ·
          </span>
          <span>Provo, UT · Remote, US</span>
        </div>
      </div>
    </footer>
  );
}
