import { describe, expect, it } from "vitest";
import { projectConfigs } from "@/data/projects";
import { RANKING_PINS } from "@/data/ranking-pins";
import { listedProjects } from "@/lib/catalog";
import { isListedProject } from "@/lib/catalog-filter";
import { COSMOS_PALETTE } from "@/lib/palette";
import { CAPABILITY_IDS, capabilityMeta, isCapabilityId } from "./capability-meta";

describe("capability groups", () => {
  it("every listed project has exactly one valid capability", () => {
    for (const p of projectConfigs.filter(isListedProject)) {
      expect(isCapabilityId(p.capability), `${p.slug} capability`).toBe(true);
    }
  });

  it("every group has at least one listed project", () => {
    const listed = projectConfigs.filter(isListedProject);
    for (const id of CAPABILITY_IDS) {
      expect(listed.some((p) => p.capability === id), id).toBe(true);
    }
  });

  it("meta covers the seven ids and every color is a palette value", () => {
    expect(Object.keys(capabilityMeta).sort()).toEqual([...CAPABILITY_IDS].sort());
    const palette = new Set<string>(Object.values(COSMOS_PALETTE));
    for (const id of CAPABILITY_IDS) expect(palette.has(capabilityMeta[id].color), id).toBe(true);
  });

  it("spreads the listed projects evenly: every group holds 3 to 9, none more than twice another", () => {
    const listed = projectConfigs.filter(isListedProject);
    const counts = CAPABILITY_IDS.map((id) => listed.filter((p) => p.capability === id).length);
    // Mobile fell from 4 to 3 when the archived Harbor client was removed.
    for (const [i, n] of counts.entries()) {
      expect(n, CAPABILITY_IDS[i]).toBeGreaterThanOrEqual(3);
      expect(n, CAPABILITY_IDS[i]).toBeLessThanOrEqual(9);
    }
    expect(Math.max(...counts)).toBeLessThanOrEqual(2 * Math.min(...counts));
  });

  it("retired the Products and Tooling & infra dumping grounds", () => {
    expect(isCapabilityId("products")).toBe(false);
    expect(isCapabilityId("tooling-infra")).toBe(false);
  });

  it("gives every group a short phone label", () => {
    for (const id of CAPABILITY_IDS) expect(capabilityMeta[id].short.length, id).toBeLessThanOrEqual(10);
  });

  it("an unknown capability is rejected", () => {
    expect(isCapabilityId("finance")).toBe(false);
    expect(isCapabilityId(undefined)).toBe(false);
  });

  it("groups carry no colour: all seven are the same white, so name and position tell them apart", () => {
    for (const id of CAPABILITY_IDS) expect(capabilityMeta[id].color.toUpperCase(), id).toBe("#FFFFFF");
    expect(CAPABILITY_IDS.length).toBe(7);
  });
});

describe("capability orbit catalog contract", () => {
  const listed = listedProjects();

  it("has exactly 37 listed projects across seven capability groups", () => {
    expect(CAPABILITY_IDS).toHaveLength(7);
    expect(listed).toHaveLength(37);
    const counts = CAPABILITY_IDS.map(
      (id) => listed.filter((project) => project.capability === id).length
    );
    expect(counts).toEqual([4, 6, 6, 6, 6, 3, 6]);
    expect(counts.reduce((sum, count) => sum + count, 0)).toBe(37);
  });

  it("places every listed project exactly once and excludes components and earlier work", () => {
    const grouped = CAPABILITY_IDS.flatMap((id) =>
      listed.filter((project) => project.capability === id)
    );
    expect(grouped).toHaveLength(listed.length);
    expect(new Set(grouped.map((project) => project.slug)).size).toBe(listed.length);

    const groupedSlugs = new Set(grouped.map((project) => project.slug));
    for (const project of projectConfigs) {
      if (project.parentSlug || project.era === "earlier") {
        expect(groupedSlugs.has(project.slug), project.slug).toBe(false);
      }
    }
  });

  it("has eleven private-source fixtures with baseline group distribution", () => {
    expect(listed.filter((project) => project.private)).toHaveLength(11);
    const privateCounts = CAPABILITY_IDS.map(
      (id) => listed.filter((project) => project.capability === id && project.private).length
    );
    expect(privateCounts).toEqual([0, 1, 1, 1, 3, 3, 2]);
    expect(privateCounts.reduce((sum, count) => sum + count, 0)).toBe(11);
  });

  it("keeps all four ranking pins listed in a valid capability group", () => {
    expect(RANKING_PINS).toHaveLength(4);
    for (const slug of RANKING_PINS) {
      const project = listed.find((candidate) => candidate.slug === slug);
      expect(project, slug).toBeDefined();
      expect(isCapabilityId(project?.capability), slug).toBe(true);
    }
  });
});
