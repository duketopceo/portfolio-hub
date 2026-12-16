import { describe, expect, it, vi, beforeEach } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

const nav = vi.hoisted(() => ({ path: "/" }));
vi.mock("next/navigation", () => ({ usePathname: () => nav.path }));
vi.mock("@/components/cosmos/use-cosmos-mode", () => ({ useCosmosMode: () => "live" }));
vi.mock("next/dynamic", () => ({
  default: () =>
    function CosmosLiveStub() {
      return <canvas data-testid="cosmos-live" />;
    },
}));

async function background(path: string) {
  nav.path = path;
  const { SiteBackground } = await import("./SiteChrome");
  return renderToStaticMarkup(<SiteBackground plate={<svg data-testid="plate" />} />);
}

describe("SiteBackground (plan U8, R17)", () => {
  beforeEach(() => vi.resetModules());

  it("mounts the live scene on home when motion is allowed", async () => {
    const html = await background("/");
    expect(html).toContain('data-cosmos="live"');
    expect(html).toContain('data-testid="cosmos-live"');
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
