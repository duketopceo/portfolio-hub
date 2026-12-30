import { describe, expect, it } from "vitest";
import { createPlanetMaterial } from "./planet-material";

const base = {
  surface: "rocky" as const,
  palette: ["#111111", "#222222", "#333333"] as [string, string, string],
  seed: 1,
  atmosphere: { strength: 0.2, color: "#FFFFFF" },
};

describe("createPlanetMaterial", () => {
  it("keeps the screen-space bump in the full tier", () => {
    const shader = createPlanetMaterial({ ...base, detail: "full" })
      .fragmentShader;
    expect(shader).not.toContain("#undef BUMP");
  });

  it("disables the derivative bump in the lite tier", () => {
    const shader = createPlanetMaterial({ ...base, detail: "lite" })
      .fragmentShader;
    expect(shader).toContain("#undef BUMP\n#define BUMP 0.0");
  });

  it("keeps the bump when detail is omitted for older callers", () => {
    const shader = createPlanetMaterial(base).fragmentShader;
    expect(shader).not.toContain("#undef BUMP");
  });
});
