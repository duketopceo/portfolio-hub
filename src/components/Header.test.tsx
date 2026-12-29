// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import Header from "./Header";
import { isNavItemActive } from "@/data/site-nav";

const route = vi.hoisted(() => ({ pathname: "/projects/khan" }));

vi.mock("next/navigation", () => ({
  usePathname: () => route.pathname,
}));

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe("Header navigation contract", () => {
  it("matches nested work routes and the /hire contact destination", () => {
    expect(isNavItemActive("/projects/khan", "/projects")).toBe(true);
    expect(isNavItemActive("/projects", "/projects")).toBe(true);
    expect(isNavItemActive("/hire", "/hire#contact")).toBe(true);
    expect(isNavItemActive("/hire", "/resume")).toBe(false);
    expect(isNavItemActive(null, "/projects")).toBe(false);
  });

  it("renders Work, About, Résumé, and Contact with one active page", () => {
    route.pathname = "/projects/khan";
    const html = renderToStaticMarkup(<Header />);

    expect(html).toContain('href="/projects"');
    expect(html).toContain('href="/about"');
    expect(html).toContain('href="/resume"');
    expect(html).toContain('href="/hire#contact"');
    expect(html).toContain("Work");
    expect(html).toContain("About");
    expect(html).toContain("Résumé");
    expect(html).toContain("Contact");
    expect(html.match(/aria-current="page"/g)).toHaveLength(1);
    expect(html).toMatch(
      /<a[^>]*href="\/projects"[^>]*aria-current="page"|<a[^>]*aria-current="page"[^>]*href="\/projects"/,
    );
  });

  it("marks Contact active on /hire", () => {
    route.pathname = "/hire";
    const html = renderToStaticMarkup(<Header />);

    expect(html).toMatch(
      /<a[^>]*href="\/hire#contact"[^>]*aria-current="page"|<a[^>]*aria-current="page"[^>]*href="\/hire#contact"/,
    );
  });
});

describe("Header mobile menu", () => {
  let container: HTMLDivElement;
  let root: Root;

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
  });

  it("closes on Escape and returns focus to the toggle", async () => {
    route.pathname = "/";
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);

    await act(async () => {
      root.render(<Header />);
    });

    const toggle = container.querySelector<HTMLButtonElement>(
      ".site-header__menubtn",
    )!;
    expect(toggle.getAttribute("aria-label")).toBe("Open menu");
    expect(toggle.getAttribute("aria-expanded")).toBe("false");

    await act(async () => {
      toggle.click();
    });

    expect(toggle.getAttribute("aria-expanded")).toBe("true");
    expect(toggle.getAttribute("aria-label")).toBe("Close menu");
    expect(container.querySelector("#site-mobile-nav")).not.toBeNull();

    await act(async () => {
      document.dispatchEvent(
        new KeyboardEvent("keydown", { key: "Escape", bubbles: true }),
      );
    });

    expect(toggle.getAttribute("aria-expanded")).toBe("false");
    expect(container.querySelector("#site-mobile-nav")).toBeNull();
    expect(document.activeElement).toBe(toggle);
  });
});
