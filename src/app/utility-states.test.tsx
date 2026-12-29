// @vitest-environment jsdom

import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/dynamic", () => ({
  default: () =>
    function UplinkLoaderStub() {
      return <div data-testid="uplink-loader" />;
    },
}));

vi.mock("@/components/DecorativeEffectBoundary", () => ({
  default: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));

vi.mock("@/lib/use-media-query", () => ({
  useMediaQuery: () => false,
}));

vi.mock("@/components/WarpFieldLayer", () => ({
  default: () => <div data-testid="warp-field" />,
}));

vi.mock("@/components/NotFoundPing", () => ({
  default: () => null,
}));

import RouteError from "./error";
import Loading from "./loading";
import NotFound from "./not-found";

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

describe("utility states", () => {
  it("renders loading through the shared page shell with a stable status name", () => {
    act(() => root.render(<Loading />));

    const status = container.querySelector('[role="status"]');
    expect(status?.getAttribute("aria-label")).toBe("Loading");
    expect(status?.textContent).toContain("Loading…");
    expect(container.querySelector(".ds-page")).not.toBeNull();
    expect(container.querySelector(".cosmic-page")).toBeNull();
  });

  it("renders safe production error copy and retries through reset", () => {
    const reset = vi.fn();
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
    const error = Object.assign(new Error("private failure detail"), {
      digest: "digest-1",
    });

    act(() => root.render(<RouteError error={error} reset={reset} />));
    expect(container.textContent).toContain("Unexpected error");
    expect(container.textContent).toContain(
      "Please try again. If the problem persists, reload the page.",
    );
    expect(container.textContent).not.toContain("private failure detail");
    expect(container.querySelector(".ds-page")).not.toBeNull();
    expect(container.querySelector(".ds-action-row")).not.toBeNull();

    const retry = container.querySelector<HTMLButtonElement>("button");
    expect(retry?.textContent).toBe("Try again");
    act(() => retry?.click());
    expect(reset).toHaveBeenCalledTimes(1);
    consoleError.mockRestore();
  });

  it("keeps not-found actions pointed at the real work registry and home", () => {
    const html = renderToStaticMarkup(<NotFound />);
    expect(html).toContain('href="/projects"');
    expect(html).toContain('href="/"');
    expect(html).toContain("Go to Projects");
    expect(html).toContain("Go to Home");
    expect(html).toContain("ds-page");
  });
});