import { describe, expect, it, vi, beforeEach } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

const chrome = vi.hoisted(() => ({
  path: "/",
  mode: "live" as "live" | "static",
}));
vi.mock("next/navigation", () => ({ usePathname: () => chrome.path }));
vi.mock("@/components/cosmos/use-cosmos-mode", () => ({
  useCosmosMode: () => chrome.mode,
}));
vi.mock("next/dynamic", () => ({
  default: () =>
    function CosmosLiveStub() {
      return <canvas data-testid="cosmos-live" />;
    },
}));

async function background(path: string, mode: "live" | "static" = "live") {
  chrome.path = path;
  chrome.mode = mode;
  const { SiteBackground } = await import("./SiteChrome");
  return renderToStaticMarkup(<SiteBackground plate={<svg data-testid="plate" />} />);
}

describe("SiteBackground (plan U8, R17)", () => {
  beforeEach(() => {
    vi.resetModules();
    chrome.mode = "live";
  });

  it("mounts the live starfield on home only in the paired full tier", async () => {
    const html = await background("/");
    expect(html).toContain('data-cosmos="live"');
    expect(html).toContain('data-scene="plate"');
    expect(html).toContain('data-cosmos-tier="full"');
    expect(html).toContain('data-testid="cosmos-live"');
  });

  it("keeps the static plate without a background canvas in static and lite tiers", async () => {
    const html = await background("/", "static");
    expect(html).toContain('data-cosmos="static"');
    expect(html).toContain('data-scene="plate"');
    expect(html).not.toContain("data-cosmos-tier");
    expect(html).not.toContain('data-testid="cosmos-live"');
    expect(html).not.toContain("<canvas");
    expect(html).toContain('data-testid="plate"');
  });

  it("keeps every other route on the static plate", async () => {
    for (const path of ["/projects", "/projects/orchestral", "/resume", "/hire"]) {
      const html = await background(path);
      expect(html, path).toContain('data-cosmos="static"');
      expect(html, path).not.toContain('data-testid="cosmos-live"');
      expect(html, path).toContain('data-testid="plate"');
    }
  });
});
