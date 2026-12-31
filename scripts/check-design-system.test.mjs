import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  APPROVED_TYPE_SCALE,
  TYPE_SCALE_ROLES,
  checkTypeTokens,
  checkTypographySource,
} from "./lib/typography-rules.mjs";

const css = (body) => `.fixture { ${body} }`;

describe("typography source guard", () => {
  it("accepts role references and inherit", () => {
    expect(checkTypographySource(css("font-size: var(--text-sm);"), "fixture.css")).toEqual([]);
    expect(checkTypographySource(css("font-size: var(--text-hero);"), "fixture.css")).toEqual([]);
    expect(checkTypographySource(css("font-size: inherit;"), "fixture.css")).toEqual([]);
  });

  it("rejects raw CSS sizes and variable fallbacks", () => {
    expect(checkTypographySource(css("font-size: 13px;"), "fixture.css")[0]).toContain(
      "raw font-size 13px",
    );
    expect(
      checkTypographySource(css("font-size: var(--text-sm, 14px);"), "fixture.css")[0],
    ).toContain("raw font-size");
    expect(checkTypographySource(css("font-size: 1.05em;"), "fixture.css")[0]).toContain(
      "raw font-size",
    );
  });

  it("allows only fluid clamp reassignment outside the token file", () => {
    expect(
      checkTypographySource(
        css("--text-hero: clamp(2rem, 5vw, 4rem); font-size: var(--text-hero);"),
        "fixture.css",
      ),
    ).toEqual([]);
    expect(
      checkTypographySource(css("--text-sm: 0.9375rem;"), "fixture.css")[0],
    ).toContain("fluid clamp");
    expect(
      checkTypographySource(css("--text-sm: clamp(12px, 2vw, 14px);"), "fixture.css")[0],
    ).toContain("fluid clamp");
  });

  it("rejects a ninth role", () => {
    expect(
      checkTypographySource(css("--text-display: 1.2rem;"), "fixture.css")[0],
    ).toContain("unsupported type role --text-display");
  });

  it("accepts shared TypeScript constants and token references", () => {
    const source = `
      const a = { fontSize: TYPE_SCALE.sm };
      const b = { fontSize: TYPE_SCALE_REM.xs };
      const c = { fontSize: TYPE_SCALE_PX["3xl"] };
      const d = { fontSize: PRINT_TYPE_SCALE.base };
      const e = { fontSize: "var(--text-lg)" };
      const f = { fontFamily: "var(--font-mono)" };
      const g = { fontFamily: SELF_CONTAINED_FONT_STACKS.body };
    `;
    expect(checkTypographySource(source, "fixture.tsx")).toEqual([]);
  });

  it("rejects raw inline sizes and font families", () => {
    expect(checkTypographySource("const a = { fontSize: 13 };", "fixture.tsx")[0]).toContain(
      "raw inline fontSize 13",
    );
    expect(
      checkTypographySource('const a = { fontSize: "0.625rem" };', "fixture.tsx")[0],
    ).toContain("raw inline fontSize");
    expect(
      checkTypographySource('const a = { fontFamily: "Inter" };', "fixture.tsx")[0],
    ).toContain("raw inline fontFamily");
    expect(
      checkTypographySource('const a = <text fontFamily="Inter" />;', "fixture.tsx")[0],
    ).toContain("raw SVG fontFamily");
  });

  it("rejects arbitrary Tailwind sizes", () => {
    expect(
      checkTypographySource('const a = <p className="text-[13px]" />;', "fixture.tsx")[0],
    ).toContain("arbitrary Tailwind size");
  });

  it("allows next/font only in the root layout with the two approved families", () => {
    const approved =
      'import { Archivo, JetBrains_Mono } from "next/font/google";';
    expect(checkTypographySource(approved, "src/app/layout.tsx")).toEqual([]);
    expect(checkTypographySource(approved, "src/app/other.tsx")[0]).toContain(
      "only allowed in src/app/layout.tsx",
    );
    expect(
      checkTypographySource(
        'import { Inter } from "next/font/google";',
        "src/app/layout.tsx",
      )[0],
    ).toContain("exactly Archivo and JetBrains_Mono");
  });

  it("rejects alternate font-loading paths", () => {
    expect(
      checkTypographySource("@font-face { font-family: Inter; }", "fixture.css").some(
        (failure) => failure.includes("external font loading"),
      ),
    ).toBe(true);
    expect(
      checkTypographySource(
        '<link href="https://fonts.googleapis.com/css2?family=Inter" rel="stylesheet" />',
        "fixture.tsx",
      )[0],
    ).toContain("external font loading");
  });

  it("accepts generated script font expressions", () => {
    const source = [
      "html,body{font-family:${SELF_CONTAINED_FONT_STACKS.mono}}",
      ".tag{font-size:${TYPE_SCALE_PX.xs}px}",
    ].join("\n");
    expect(checkTypographySource(source, "scripts/media/example.mjs")).toEqual([]);
  });

  it("keeps the production global error on approved typography", () => {
    const source = readFileSync("src/app/global-error.tsx", "utf8");
    expect(checkTypographySource(source, "src/app/global-error.tsx")).toEqual([]);
    expect(source).not.toContain("Space Grotesk");
    expect(source).toContain("TYPE_SCALE_REM");
  });
});

describe("type token contract", () => {
  const tokenSource = readFileSync("src/app/design-system/tokens.css", "utf8");

  it("has exactly the eight approved role names", () => {
    expect(TYPE_SCALE_ROLES).toEqual([
      "xs",
      "sm",
      "base",
      "lg",
      "xl",
      "2xl",
      "3xl",
      "hero",
    ]);
    expect(Object.keys(APPROVED_TYPE_SCALE)).toEqual(TYPE_SCALE_ROLES);
    expect(checkTypeTokens(tokenSource)).toEqual([]);
  });

  it("rejects missing and extra token roles", () => {
    expect(
      checkTypeTokens(tokenSource.replace("  --text-hero: clamp(2.75rem, 1rem + 8vw, 6.5rem);\n", "")),
    ).toContain("src/app/design-system/tokens.css: missing type role --text-hero");
    expect(
      checkTypeTokens(`${tokenSource}\n:root { --text-display: 2rem; }`).some((failure) =>
        failure.includes("unsupported type role --text-display"),
      ),
    ).toBe(true);
  });

  it("rejects value drift in an approved role", () => {
    expect(
      checkTypeTokens(
        tokenSource.replace("--text-sm: 0.875rem;", "--text-sm: 0.9375rem;"),
      ).some((failure) =>
        failure.includes("--text-sm must be 0.875rem; received 0.9375rem"),
      ),
    ).toBe(true);
  });
});