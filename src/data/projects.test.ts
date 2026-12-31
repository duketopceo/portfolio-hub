import { describe, expect, it } from "vitest";
import { projectConfigs } from "./projects";

describe("ProjectConfig.repoCreatedAt", () => {
  it("maps the bot-owned GitHub creation date into project config", () => {
    const crucible = projectConfigs.find((project) => project.slug === "crucible");
    expect(crucible?.repoCreatedAt).toBe("2026-08-30");
    expect(Object.prototype.hasOwnProperty.call(crucible, "repoCreatedAt")).toBe(true);
  });

  it("derives the earlier-work display year in UTC", () => {
    const aiDebateArena = projectConfigs.find((project) => project.slug === "ai-debate-arena");
    expect(aiDebateArena?.repoCreatedAt).toBe("2026-04-30");
    const year = new Date(`${aiDebateArena?.repoCreatedAt}T00:00:00Z`).getUTCFullYear();
    expect(year).toBe(2026);
  });

  it("does not invent a creation date when the GitHub value is absent", () => {
    const undated = projectConfigs.find((project) => project.slug === "kurultai");
    expect(undated?.repoCreatedAt).toBeUndefined();
    expect(Object.prototype.hasOwnProperty.call(undated, "repoCreatedAt")).toBe(false);
  });
});