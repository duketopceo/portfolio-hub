import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

const media = vi.hoisted(() => ({
  reduced: false,
  fine: true,
  queries: [] as string[],
}));

vi.mock("next/dynamic", () => ({
  default: () =>
    function PredictiveArcCanvasStub() {
      return <canvas data-testid="predictive-arc" />;
    },
}));

vi.mock("@/components/DecorativeEffectBoundary", () => ({
  default: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));

vi.mock("@/lib/use-media-query", () => ({
  useMediaQuery: (query: string) => {
    media.queries.push(query);
    return media.fine && !media.reduced;
  },
}));

import DossierArcField from "./DossierArcField";

describe("DossierArcField", () => {
  it("gates the canvas on width, pointer type, and motion preference", () => {
    media.queries.length = 0;

    renderToStaticMarkup(<DossierArcField />);

    expect(media.queries).toContain(
      "(min-width: 768px) and (pointer: fine) and (prefers-reduced-motion: no-preference)",
    );
  });

  it("renders the decorative canvas for fine-pointer motion", () => {
    media.reduced = false;
    media.fine = true;
    const html = renderToStaticMarkup(<DossierArcField />);
    expect(html).toContain("dossier-hero__arcs");
    expect(html).toContain('data-testid="predictive-arc"');
  });

  it("keeps the static hero on touch-sized screens", () => {
    media.reduced = false;
    media.fine = false;
    expect(renderToStaticMarkup(<DossierArcField />)).toBe("");
  });

  it("keeps the static hero when motion is reduced", () => {
    media.reduced = true;
    media.fine = true;
    expect(renderToStaticMarkup(<DossierArcField />)).toBe("");
  });
});
