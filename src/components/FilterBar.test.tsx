// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { projectConfigs } from "@/data/projects";
import { RANKING_PINS } from "@/data/ranking-pins";
import { toClientProject } from "@/lib/client-project";
import { isListedProject } from "@/lib/catalog-filter";
import { rankProjects } from "@/lib/ranking";
import type { EnrichedProject } from "@/lib/types";
import { CAPABILITY_IDS, capabilityMeta } from "@/data/capability-meta";
import { isProjectLive } from "@/lib/deployments";
import FilterBar from "./FilterBar";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const enriched = projectConfigs.filter(isListedProject).map((p) => ({
  ...p,
  repo: null,
  stars: 0,
  language: null,
  languages: [],
  forks: 0,
  openIssuesCount: 0,
  ciStatus: null,
  lastUpdated: "",
  githubUrl: null,
})) as unknown as EnrichedProject[];
const ranked = rankProjects(enriched).map(toClientProject);

describe("FilterBar, the archive", () => {
  let container: HTMLDivElement;
  let root: Root;
  const publicRanked = ranked.filter((p) => !p.private);
  const tierOf = (p: EnrichedProject) => p.showcaseCard?.tier;
  const pins = new Set<string>(RANKING_PINS);

  async function mount(projects = publicRanked, privateCount = 7) {
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    await act(async () => {
      root.render(<FilterBar projects={projects} privateCount={privateCount} />);
    });
  }

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
  });

  const pill = (key: string) =>
    container.querySelector<HTMLButtonElement>(`#catalog-filter-${key}`)!;
  const statusPill = (key: string) =>
    container.querySelector<HTMLButtonElement>(`#catalog-status-${key}`)!;
  const search = () => container.querySelector<HTMLInputElement>('input[type="search"]')!;
  const cardSlugs = () =>
    [...container.querySelectorAll(".lead-card .lead-card__title a")].map((a) =>
      a.getAttribute("href")!.replace("/projects/", "")
    );
  const rowSlugs = () =>
    [...container.querySelectorAll(".catalog-small__row a")].map((a) =>
      a.getAttribute("href")!.replace("/projects/", "")
    );

  async function type(value: string) {
    await act(async () => {
      const input = search();
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
      setter.call(input, value);
      input.dispatchEvent(new Event("input", { bubbles: true }));
    });
  }

  it("by default shows the flagships, then tier A and B cards, then smaller tools as rows", async () => {
    await mount();
    const leads = [...container.querySelectorAll('[data-variant="flagship"]')];
    expect(leads).toHaveLength(RANKING_PINS.length);
    const strong = publicRanked.filter((p) => !pins.has(p.slug) && (tierOf(p) === "A" || tierOf(p) === "B"));
    const small = publicRanked.filter((p) => !pins.has(p.slug) && tierOf(p) !== "A" && tierOf(p) !== "B");
    expect(cardSlugs()).toEqual([...RANKING_PINS, ...strong.map((p) => p.slug)]);
    expect(rowSlugs()).toEqual(small.map((p) => p.slug));
    expect(container.querySelector("details.catalog-small")?.hasAttribute("open")).toBe(false);
    expect(container.querySelector(".category-group")).toBeNull();
  });

  it("names no private project and states the private count on one line", async () => {
    await mount(ranked, 7);
    expect(container.textContent).toContain("Plus 7 private and client projects, details on request.");
    for (const p of ranked.filter((r) => r.private)) {
      expect(container.innerHTML).not.toContain(`/projects/${p.slug}"`);
    }
  });

  it("search matches name, tagline and stack, case-insensitively", async () => {
    await mount();
    await type("RUST");
    const expected = publicRanked
      .filter((p) =>
        [p.displayName, p.tagline, ...p.techStack].some((t) => t.toLowerCase().includes("rust"))
      )
      .map((p) => p.slug);
    expect(expected).toContain("kurultai");
    expect([...cardSlugs(), ...rowSlugs()].sort()).toEqual([...expected].sort());
    expect(container.querySelector('[data-variant="flagship"]')).toBeNull();
  });

  it("the Live status shows only live projects", async () => {
    await mount();
    await act(async () => statusPill("live").click());
    const expected = publicRanked.filter((p) => isProjectLive(p)).map((p) => p.slug);
    expect(expected.length).toBeGreaterThan(0);
    expect([...cardSlugs(), ...rowSlugs()].sort()).toEqual([...expected].sort());
    expect(statusPill("live").getAttribute("aria-pressed")).toBe("true");
  });

  it("search and capability combine, and Clear restores the full list", async () => {
    await mount();
    await act(async () => pill("retrieval-memory").click());
    await type("rust");
    const expected = publicRanked
      .filter((p) => p.capability === "retrieval-memory")
      .filter((p) => [p.displayName, p.tagline, ...p.techStack].some((t) => t.toLowerCase().includes("rust")))
      .map((p) => p.slug);
    expect([...cardSlugs(), ...rowSlugs()].sort()).toEqual([...expected].sort());
    await type("zzzz-no-such-project");
    expect(container.textContent).toContain("No projects match");
    const clear = [...container.querySelectorAll("button")].find((b) => b.textContent === "Clear filters")!;
    await act(async () => clear.click());
    expect(search().value).toBe("");
    expect(pill("all").getAttribute("aria-pressed")).toBe("true");
    expect(container.querySelectorAll('[data-variant="flagship"]')).toHaveLength(RANKING_PINS.length);
  });

  it("opens on the group named in ?group= (the map links)", async () => {
    window.history.replaceState({}, "", "/projects?group=hardware-sim");
    try {
      await mount();
      expect(pill("hardware-sim").getAttribute("aria-pressed")).toBe("true");
      expect(container.querySelector("[data-lead-rank]")).toBeNull();
      const expected = publicRanked.filter((p) => p.capability === "hardware-sim").map((p) => p.slug);
      expect([...cardSlugs(), ...rowSlugs()].sort()).toEqual([...expected].sort());
    } finally {
      window.history.replaceState({}, "", "/");
    }
  });

  it("ignores the retired ?category= parameter", async () => {
    window.history.replaceState({}, "", "/projects?category=apps");
    try {
      await mount();
      expect(pill("all").getAttribute("aria-pressed")).toBe("true");
    } finally {
      window.history.replaceState({}, "", "/");
    }
  });

  it("offers one pill per capability group with its count", async () => {
    await mount();
    for (const id of CAPABILITY_IDS) {
      const count = publicRanked.filter((p) => p.capability === id).length;
      if (count === 0) continue;
      expect(pill(id).textContent).toContain(capabilityMeta[id].label);
      expect(pill(id).textContent).toContain(String(count));
    }
  });
});
