import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

function pngDimensions(file: string) {
  const bytes = readFileSync(file);
  expect(bytes.subarray(0, 8).toString("hex")).toBe("89504e470d0a1a0a");
  return {
    width: bytes.readUInt32BE(16),
    height: bytes.readUInt32BE(20),
  };
}

function icoSizes(file: string) {
  const bytes = readFileSync(file);
  expect(bytes.readUInt16LE(0)).toBe(0);
  expect(bytes.readUInt16LE(2)).toBe(1);
  const count = bytes.readUInt16LE(4);
  return Array.from({ length: count }, (_, index) => {
    const entry = 6 + index * 16;
    return {
      width: bytes.readUInt8(entry) || 256,
      height: bytes.readUInt8(entry + 1) || 256,
    };
  });
}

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

  it("ships reticle icons and share image at the declared sizes", async () => {
    const { metadata } = await import("@/app/layout");
    const icons = metadata.icons as {
      icon: Array<{ url: string; sizes?: string; type?: string }>;
      shortcut?: string;
      apple?: string;
    };

    expect(icons.icon).toEqual([
      { url: "/brand/favicon.svg", type: "image/svg+xml" },
      { url: "/brand/favicon-32.png", sizes: "32x32", type: "image/png" },
      { url: "/brand/favicon-16.png", sizes: "16x16", type: "image/png" },
    ]);
    expect(icons.shortcut).toBe("/brand/favicon.ico");
    expect(icons.apple).toBe("/brand/apple-touch-icon.png");
    expect(JSON.stringify(metadata)).toContain("/brand/og-image.png");

    for (const asset of [
      "public/brand/favicon.svg",
      "public/brand/favicon.ico",
      "public/brand/favicon-32.png",
      "public/brand/favicon-16.png",
      "public/brand/apple-touch-icon.png",
      "public/brand/og-image.png",
      "src/app/favicon.ico",
    ]) {
      expect(existsSync(asset)).toBe(true);
    }

    expect(pngDimensions("public/brand/favicon-16.png")).toEqual({
      width: 16,
      height: 16,
    });
    expect(pngDimensions("public/brand/favicon-32.png")).toEqual({
      width: 32,
      height: 32,
    });
    expect(pngDimensions("public/brand/apple-touch-icon.png")).toEqual({
      width: 180,
      height: 180,
    });
    expect(pngDimensions("public/brand/og-image.png")).toEqual({
      width: 1200,
      height: 630,
    });
    expect(icoSizes("public/brand/favicon.ico")).toEqual([
      { width: 16, height: 16 },
      { width: 32, height: 32 },
    ]);
    expect(icoSizes("src/app/favicon.ico")).toEqual([
      { width: 16, height: 16 },
      { width: 32, height: 32 },
    ]);
    expect(readFileSync("src/app/favicon.ico")).toEqual(
      readFileSync("public/brand/favicon.ico"),
    );

    const svg = readFileSync("public/brand/favicon.svg", "utf8");
    expect(svg).toContain('aria-label="Luke Kimball"');
    expect(svg).not.toContain("Cosmic Intelligence");
  });
});
