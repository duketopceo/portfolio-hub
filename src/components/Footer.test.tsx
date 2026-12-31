import { describe, expect, it } from "vitest";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import Footer from "./Footer";

describe("Footer", () => {
  it("links the public email, site destinations, and identity profiles", () => {
    const html = renderToStaticMarkup(<Footer />);

    expect(html).toContain('href="mailto:hello@luke-the-duke.com"');
    expect(html).toContain('data-umami-event="contact-email"');
    expect(html).toContain('data-umami-event-source="contact"');
    expect(html).not.toContain('data-umami-event="profile-link"');
    expect(html).not.toContain('data-umami-event="show-link"');
    expect(html).toContain('href="/projects"');
    expect(html).toContain('href="/about"');
    expect(html).toContain('href="/resume"');
    expect(html).toContain('href="/hire#contact"');
    expect(html).toContain('href="https://github.com/duketopceo"');
    expect(html).toContain('href="https://linkedin.com/in/lukekimball2789"');
  });

  it("exposes HTML, JSON, Markdown, PDF, and llms.txt formats", () => {
    const html = renderToStaticMarkup(<Footer />);

    for (const href of [
      "/resume",
      "/resume.json",
      "/resume.md",
      "/resume.pdf",
      "/llms.txt",
    ]) {
      expect(html).toContain(`href="${href}"`);
    }
    expect(html).toContain('data-umami-event-format="json"');
    expect(html).toContain('data-umami-event-format="markdown"');
    expect(html).toContain('data-umami-event-format="pdf"');
    expect(html).not.toContain('data-umami-event-format="html"');
    expect(html).not.toContain('data-umami-event-format="llms-txt"');
    expect(html).not.toContain('data-umami-event-source="footer"');

    const publicRoot = join(process.cwd(), "public");
    expect(existsSync(join(publicRoot, "resume.pdf"))).toBe(true);
    expect(existsSync(join(publicRoot, "llms.txt"))).toBe(true);
    expect(existsSync(join(process.cwd(), "src/app/resume.json/route.ts"))).toBe(true);
    expect(existsSync(join(process.cwd(), "src/app/resume.md/route.ts"))).toBe(true);
  });
});
