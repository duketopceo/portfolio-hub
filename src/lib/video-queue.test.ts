import { describe, expect, it } from "vitest";
import queue from "@/data/video-queue.json";
import snapshot from "@/data/ranking-snapshot.json";
import { projectConfigs } from "@/data/projects";
import { RANKING_PINS } from "@/data/ranking-pins";
import { isListedProject } from "@/lib/catalog-filter";
import { buildRanking } from "@/lib/ranking";

describe("frozen video queue", () => {
  // Entries added to the catalog after the queue was frozen. They rank, but the
  // frozen production queue does not include them.
  const ADDED_AFTER_FREEZE = new Set(["reactor-sim"]);
  // The queue was frozen under the five 2026-11-10 pins; the four-flagship pins
  // (2026-12-16) change the site's order, not the order videos were produced in.
  const PINS_AT_FREEZE = ["orchestral", "argus", "kurultai", "open-computer", "tallyline"];
  const ranked = buildRanking(projectConfigs.filter((p) => !ADDED_AFTER_FREEZE.has(p.slug)), {
    pins: PINS_AT_FREEZE,
    pinCount: PINS_AT_FREEZE.length,
  })
    .slice(0, 15)
    .map((p) => p.slug);

  it("holds the top 15 ranked projects, leads first", () => {
    expect(queue.slugs).toHaveLength(15);
    expect(new Set(queue.slugs).size).toBe(15);
    expect(queue.slugs).toEqual(ranked);
    expect(queue.slugs.slice(0, PINS_AT_FREEZE.length)).toEqual(PINS_AT_FREEZE);
    // Every current flagship is still in the queue.
    for (const pin of RANKING_PINS) expect(queue.slugs).toContain(pin);
  });

  it("was frozen from the committed snapshot", () => {
    expect(queue.asOf).toBe(snapshot.asOf);
  });

  it("names only listed catalog projects", () => {
    const listed = new Set(projectConfigs.filter(isListedProject).map((p) => p.slug));
    for (const slug of queue.slugs) expect(listed.has(slug)).toBe(true);
  });
});
