import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

vi.mock("next/navigation", () => ({ usePathname: () => "/" }));
// next/font only runs under the Next compiler; the metadata test needs the module, not the fonts.
vi.mock("next/font/google", () => {
  const font = () => ({ variable: "", className: "" });
  return { Archivo: font, JetBrains_Mono: font };
});

describe("brand", () => {
  it("header names Luke Kimball, not the theme", async () => {
    const { default: Header } = await import("@/components/Header");
    const html = renderToStaticMarkup(<Header />);
    expect(html).toContain('aria-label="Luke Kimball home"');
    expect(html).toMatch(/class="site-header__brand">Luke Kimball</);
    expect(html).not.toContain("Cosmic Intelligence");
  });

  it("footer names Luke Kimball, not the theme", async () => {
    const { default: Footer } = await import("@/components/Footer");
    const html = renderToStaticMarkup(<Footer />);
    expect(html).toContain("Luke Kimball");
    expect(html).not.toContain("Cosmic Intelligence");
  });

  it("page titles use the name", async () => {
    const { metadata } = await import("@/app/layout");
    expect(metadata.title).toEqual({
      default: "Luke Kimball · Applied AI engineer",
      template: "%s · Luke Kimball",
    });
    expect(JSON.stringify(metadata)).not.toContain("Cosmic Intelligence");
  });
});
