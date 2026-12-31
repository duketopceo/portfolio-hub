// @vitest-environment jsdom

import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi, beforeEach } from "vitest";

const chrome = vi.hoisted(() => ({
  path: "/",
  mode: "live" as "live" | "static",
  fail: false,
}));
vi.mock("next/navigation", () => ({ usePathname: () => chrome.path }));
vi.mock("@/components/cosmos/use-cosmos-mode", () => ({
  useCosmosMode: () => chrome.mode,
}));
vi.mock("@/components/cosmos/CosmosLive", () => ({
  default: function CosmosLiveStub() {
    if (chrome.fail) throw new Error("lazy background failed");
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
  let container: HTMLDivElement | null = null;
  let root: Root | null = null;

  beforeEach(() => {
    vi.resetModules();
    chrome.mode = "live";
    chrome.fail = false;
  });

  afterEach(() => {
    if (root) act(() => root?.unmount());
    root = null;
    container?.remove();
    container = null;
  });

  it("server-renders the static plate before engagement", async () => {
    const html = await background("/");
    expect(html).toContain('data-cosmos="static"');
    expect(html).toContain('data-scene="plate"');
    expect(html).toContain('data-testid="plate"');
    expect(html).not.toContain('data-testid="cosmos-live"');
    expect(html).not.toContain("<canvas");
  });

  it("mounts the live starfield on home after engagement in the paired full tier", async () => {
    chrome.path = "/";
    chrome.mode = "live";
    const { SiteBackground } = await import("./SiteChrome");
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    await act(async () => {
      root?.render(<SiteBackground plate={<svg data-testid="plate" />} />);
    });
    expect(container.querySelector("[data-cosmos]")?.getAttribute("data-cosmos")).toBe(
      "static",
    );

    await act(async () => {
      window.dispatchEvent(new Event("pointerdown"));
      await Promise.resolve();
    });
    await vi.waitFor(() => {
      expect(container?.querySelector('[data-testid="cosmos-live"]')).not.toBeNull();
    });
    expect(container.querySelector("[data-cosmos]")?.getAttribute("data-cosmos")).toBe(
      "live",
    );
    expect(container.querySelector("[data-cosmos]")?.getAttribute("data-scene")).toBe(
      "plate",
    );
    expect(
      container.querySelector("[data-cosmos]")?.getAttribute("data-cosmos-tier"),
    ).toBe("full");
  });

  it("keeps the static plate when the lazy background fails", async () => {
    chrome.path = "/";
    chrome.fail = true;
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      const { SiteBackground } = await import("./SiteChrome");
      container = document.createElement("div");
      document.body.appendChild(container);
      root = createRoot(container);
      await act(async () => {
        root?.render(<SiteBackground plate={<svg data-testid="plate" />} />);
      });

      await act(async () => {
        window.dispatchEvent(new Event("pointerdown"));
        await Promise.resolve();
      });
      await vi.waitFor(() => expect(consoleError).toHaveBeenCalled());
      await act(async () => {
        await Promise.resolve();
      });

      expect(
        container.querySelector("[data-cosmos]")?.getAttribute("data-cosmos"),
      ).toBe("static");
      expect(container.querySelector('[data-testid="plate"]')).not.toBeNull();
      expect(container.querySelector("canvas")).toBeNull();
    } finally {
      consoleError.mockRestore();
    }
  });

  it("does not arm the home background from reading-route interaction", async () => {
    chrome.path = "/projects";
    const { SiteBackground } = await import("./SiteChrome");
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    await act(async () => {
      root?.render(<SiteBackground plate={<svg data-testid="plate" />} />);
    });

    await act(async () => {
      window.dispatchEvent(new Event("pointerdown"));
      window.dispatchEvent(new Event("keydown"));
      await Promise.resolve();
    });
    expect(container.querySelector('[data-testid="cosmos-live"]')).toBeNull();

    chrome.path = "/";
    await act(async () => {
      root?.render(<SiteBackground plate={<svg data-testid="plate" />} />);
    });
    await act(async () => {
      window.dispatchEvent(new Event("pointerdown"));
      await Promise.resolve();
    });
    await vi.waitFor(() => {
      expect(container?.querySelector('[data-testid="cosmos-live"]')).not.toBeNull();
    });
  });

  it.each(["pointermove", "keydown", "touchstart", "wheel"])(
    "mounts the live starfield after %s engagement",
    async (eventName) => {
      chrome.path = "/";
      const { SiteBackground } = await import("./SiteChrome");
      container = document.createElement("div");
      document.body.appendChild(container);
      root = createRoot(container);
      await act(async () => {
        root?.render(<SiteBackground plate={<svg data-testid="plate" />} />);
      });

      await act(async () => {
        window.dispatchEvent(new Event(eventName));
        await Promise.resolve();
      });
      await vi.waitFor(() => {
        expect(container?.querySelector('[data-testid="cosmos-live"]')).not.toBeNull();
      });
    },
  );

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
