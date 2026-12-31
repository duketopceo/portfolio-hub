// @vitest-environment jsdom

import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const QUERY =
  "(min-width: 768px) and (pointer: fine) and (prefers-reduced-motion: no-preference)";

const media = vi.hoisted(() => ({ matches: false }));

vi.mock("next/dynamic", () => ({
  default: () =>
    function PredictiveArcCanvasStub() {
      return <canvas data-testid="predictive-arc" />;
    },
}));

vi.mock("@/components/DecorativeEffectBoundary", () => ({
  default: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));

import DossierArcField from "./DossierArcField";

describe("DossierArcField media gate", () => {
  let container: HTMLDivElement;
  let root: Root | null = null;
  let matchMedia: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    media.matches = false;
    matchMedia = vi.fn().mockImplementation((query: string) => ({
      matches: media.matches,
      media: query,
      addEventListener: () => {},
      removeEventListener: () => {},
    }));
    Object.defineProperty(window, "matchMedia", {
      configurable: true,
      value: matchMedia,
    });
    container = document.createElement("div");
    document.body.appendChild(container);
  });

  afterEach(() => {
    if (root) act(() => root?.unmount());
    root = null;
    container.remove();
  });

  async function render() {
    root = createRoot(container);
    await act(async () => {
      root?.render(<DossierArcField />);
    });
  }

  it("uses the real media hook and renders only when the full query matches", async () => {
    media.matches = true;
    await render();

    expect(matchMedia).toHaveBeenCalledWith(QUERY);
    expect(
      container.querySelector('[data-testid="predictive-arc"]'),
    ).not.toBeNull();
  });

  it("keeps the static hero when the full query does not match", async () => {
    media.matches = false;
    await render();

    expect(matchMedia).toHaveBeenCalledWith(QUERY);
    expect(container.querySelector("canvas")).toBeNull();
  });
});