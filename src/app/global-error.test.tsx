import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import GlobalError from "./global-error";

describe("global error", () => {
  it("is self-contained and renders its own document, safe copy, and retry action", () => {
    const source = readFileSync("src/app/global-error.tsx", "utf8");
    expect(source).not.toContain("globals.css");
    expect(source).not.toContain("@/components");
    expect(source).not.toContain("@/app/");
    expect(source).toContain('from "@/lib/type-scale"');

    const html = renderToStaticMarkup(
      <GlobalError
        error={Object.assign(new Error("hidden production detail"), {
          digest: "digest-2",
        })}
        reset={vi.fn()}
      />,
    );
    expect(html).toContain('<html lang="en">');
    expect(html).toContain("<body");
    expect(html).toContain("Something went wrong");
    expect(html).toContain("A critical error occurred. Please try again.");
    expect(html).toContain("Try again");
    expect(html).not.toContain("hidden production detail");
  });
});