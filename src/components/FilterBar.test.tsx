// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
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
import { GROUP_EVENT } from "@/lib/gravity-map";
import FilterBar from "./FilterBar";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn() }),
}));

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

const searchFields = (p: EnrichedProject) => [
  p.displayName,
  p.tagline,
  p.description,
  p.outcome ?? "",
  ...p.techStack,
];

describe("FilterBar, the archive", () => {
  let container: HTMLDivElement;
  let root: Root;
  const publicRanked = ranked.filter((p) => !p.private);
  const privateListedCount = ranked.filter((p) => p.private).length;
  const tierOf = (p: EnrichedProject) => p.showcaseCard?.tier;
  const pins = new Set<string>(RANKING_PINS);

  async function mount(projects = publicRanked, privateCount = privateListedCount) {
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    await act(async () => {
      root.render(<FilterBar projects={projects} privateCount={privateCount} />);
    });
  }

  beforeEach(() => {
    window.history.replaceState({}, "", "/projects");
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
  });

  const pill = (key: string) =>
    container.querySelector<HTMLButtonElement>(`#catalog-filter-${key}`)!;
  const statusPill = (key: string) =>
    container.querySelector<HTMLButtonElement>(`#catalog-status-${key}`)!;
  const search = () => container.querySelector<HTMLInputElement>('input[type="search"]')!;
  const viewButton = (view: "list" | "map") =>
    container.querySelector<HTMLButtonElement>(`#catalog-view-${view}`)!;
  const cardSlugs = () =>
    [...container.querySelectorAll(".lead-card .lead-card__title a")].map((a) =>
      a.getAttribute("href")!.replace("/projects/", "")
    );
  const denseSlugs = () =>
    [...container.querySelectorAll<HTMLElement>("[data-dense-project]")].map(
      (row) => row.dataset.denseProject!
    );
  const strongRowSlugs = () =>
    [...container.querySelectorAll<HTMLElement>(".projects-strong [data-dense-project]")].map(
      (row) => row.dataset.denseProject!
    );
  const smallRowSlugs = () =>
    [...container.querySelectorAll("details.catalog-small .catalog-small__row a")].map((a) =>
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

  it("shows flagships, dense shipped-work rows, then smaller tools in a closed disclosure", async () => {
    await mount();
    const leads = [...container.querySelectorAll('[data-variant="flagship"]')];
    expect(leads).toHaveLength(RANKING_PINS.length);
    const strong = publicRanked.filter((p) => !pins.has(p.slug) && (tierOf(p) === "A" || tierOf(p) === "B"));
    const small = publicRanked.filter((p) => !pins.has(p.slug) && tierOf(p) !== "A" && tierOf(p) !== "B");
    expect(cardSlugs()).toEqual([...RANKING_PINS]);
    expect(strongRowSlugs()).toEqual(strong.map((p) => p.slug));
    expect(smallRowSlugs()).toEqual(small.map((p) => p.slug));
    expect(container.querySelector("details.catalog-small")?.hasAttribute("open")).toBe(false);
    expect(container.querySelector(".category-group")).toBeNull();
  });

  it("names no private project and states the real private count, including in the map", async () => {
    expect(privateListedCount).toBe(11);
    await mount(ranked);
    expect(container.textContent).toContain(
      `Plus ${privateListedCount} private and client projects, details on request.`
    );
    await act(async () => viewButton("map").click());
    for (const p of ranked.filter((r) => r.private)) {
      expect(container.innerHTML).not.toContain(`/projects/${p.slug}`);
      expect(container.innerHTML).not.toContain(p.displayName);
    }
  });

  it("search matches name, tagline, description, outcome and stack, case-insensitively", async () => {
    const base = publicRanked[0];
    const fixture = [
      {
        ...base,
        slug: "description-only",
        displayName: "Alpha",
        tagline: "Plain words",
        description: "UniqueDescriptionNeedle in the long copy",
        outcome: undefined,
        techStack: [],
        private: false,
      },
      {
        ...base,
        slug: "outcome-only",
        displayName: "Beta",
        tagline: "Plain words",
        description: "Plain words",
        outcome: "UniqueOutcomeNeedle in the measured result",
        techStack: [],
        private: false,
      },
      {
        ...base,
        slug: "stack-only",
        displayName: "Gamma",
        tagline: "Plain words",
        description: "Plain words",
        outcome: undefined,
        techStack: ["UniqueStackNeedle"],
        private: false,
      },
    ] as EnrichedProject[];

    await mount(fixture, 0);
    await type("uniquedescriptionneedle");
    expect(denseSlugs()).toEqual(["description-only"]);
    await type("uniqueoutcomeneedle");
    expect(denseSlugs()).toEqual(["outcome-only"]);
    await type("uniquestackneedle");
    expect(denseSlugs()).toEqual(["stack-only"]);
    await type("PLAIN");
    expect(denseSlugs().sort()).toEqual(["description-only", "outcome-only", "stack-only"]);
    expect(container.querySelector('[data-variant="flagship"]')).toBeNull();
  });

  it("search matches the catalog description and outcome", async () => {
    await mount();
    const words = (value: string) =>
      value
        .toLowerCase()
        .split(/[^a-z0-9]+/)
        .filter((word) => word.length >= 6);
    const descriptionCase = publicRanked
      .map((p) => ({
        p,
        token: words(p.description).find(
          (word) =>
            ![p.displayName, p.tagline, p.outcome ?? "", ...p.techStack].some((field) =>
              field.toLowerCase().includes(word)
            )
        ),
      }))
      .find((entry) => entry.token);
    const outcomeCase = publicRanked
      .map((p) => ({
        p,
        token: words(p.outcome ?? "").find(
          (word) =>
            ![p.displayName, p.tagline, p.description, ...p.techStack].some((field) =>
              field.toLowerCase().includes(word)
            )
        ),
      }))
      .find((entry) => entry.token);
    expect(descriptionCase).toBeTruthy();
    expect(outcomeCase).toBeTruthy();

    for (const entry of [descriptionCase!, outcomeCase!]) {
      await type(entry.token!);
      const expected = publicRanked
        .filter((p) => searchFields(p).some((t) => t.toLowerCase().includes(entry.token!)))
        .map((p) => p.slug);
      expect(denseSlugs().sort()).toEqual(expected.sort());
    }
  });

  it("the Live status shows only live projects", async () => {
    await mount();
    await act(async () => statusPill("live").click());
    const expected = publicRanked.filter((p) => isProjectLive(p)).map((p) => p.slug);
    expect(expected.length).toBeGreaterThan(0);
    expect(denseSlugs().sort()).toEqual([...expected].sort());
    expect(statusPill("live").getAttribute("aria-pressed")).toBe("true");
    expect(new URL(window.location.href).searchParams.get("status")).toBe("live");
  });

  it("search and capability combine, and Clear restores the full list and URL", async () => {
    await mount();
    await act(async () => pill("retrieval-memory").click());
    await type("rust");
    const expected = publicRanked
      .filter((p) => p.capability === "retrieval-memory")
      .filter((p) => searchFields(p).some((t) => t.toLowerCase().includes("rust")))
      .map((p) => p.slug);
    expect(denseSlugs().sort()).toEqual([...expected].sort());
    await type("zzzz-no-such-project");
    expect(container.textContent).toContain("No projects match");
    const clear = [...container.querySelectorAll("button")].find((b) => b.textContent === "Clear filters")!;
    await act(async () => clear.click());
    expect(search().value).toBe("");
    expect(pill("all").getAttribute("aria-pressed")).toBe("true");
    expect(statusPill("all").getAttribute("aria-pressed")).toBe("true");
    expect(window.location.search).toBe("");
    expect(container.querySelectorAll('[data-variant="flagship"]')).toHaveLength(RANKING_PINS.length);
  });

  it("opens on the group named in ?group= and restores query and status", async () => {
    const target = publicRanked.find(
      (p) => p.capability === "hardware-sim" && !isProjectLive(p) && !p.latestRelease
    )!;
    const q = target.displayName;
    window.history.replaceState(
      {},
      "",
      `/projects?group=hardware-sim&status=experiment&q=${encodeURIComponent(q)}`
    );
    await mount();
    expect(pill("hardware-sim").getAttribute("aria-pressed")).toBe("true");
    expect(statusPill("experiment").getAttribute("aria-pressed")).toBe("true");
    expect(search().value).toBe(q);
    expect(container.querySelector("[data-lead-rank]")).toBeNull();
    const expected = publicRanked
      .filter((p) => p.capability === "hardware-sim")
      .filter((p) => !isProjectLive(p) && !p.latestRelease)
      .filter((p) => searchFields(p).some((t) => t.toLowerCase().includes(q.toLowerCase())))
      .map((p) => p.slug);
    expect(denseSlugs().sort()).toEqual([...expected].sort());
  });

  it("falls back safely when group or status URL values are invalid", async () => {
    window.history.replaceState({}, "", "/projects?group=not-a-group&status=bogus&q=RUST");
    await mount();
    expect(pill("all").getAttribute("aria-pressed")).toBe("true");
    expect(statusPill("all").getAttribute("aria-pressed")).toBe("true");
    expect(search().value).toBe("RUST");
    const url = new URL(window.location.href);
    expect(url.searchParams.get("group")).toBeNull();
    expect(url.searchParams.get("status")).toBeNull();
    expect(url.searchParams.get("q")).toBe("RUST");
  });

  it("restores filter state on popstate for browser back and forward", async () => {
    await mount();
    await act(async () => pill("hardware-sim").click());
    expect(new URL(window.location.href).searchParams.get("group")).toBe("hardware-sim");

    window.history.replaceState({}, "", "/projects?group=retrieval-memory&status=live");
    await act(async () => {
      window.dispatchEvent(new PopStateEvent("popstate"));
    });
    expect(pill("retrieval-memory").getAttribute("aria-pressed")).toBe("true");
    expect(statusPill("live").getAttribute("aria-pressed")).toBe("true");
    expect(denseSlugs()).toEqual(
      publicRanked
        .filter((p) => p.capability === "retrieval-memory" && isProjectLive(p))
        .map((p) => p.slug)
    );
  });

  it("switches between the dense list and the full SVG map", async () => {
    await mount();
    expect(container.querySelector('figure svg[aria-label^="Lead projects"]')).toBeNull();
    await act(async () => viewButton("map").click());
    expect(container.querySelectorAll('figure svg[aria-label^="Lead projects"]').length).toBeGreaterThan(0);
    expect(container.textContent).toContain("View as sphere");
    expect(container.querySelector('[data-umami-event="gravity-group"]')).not.toBeNull();
    expect(container.querySelector('[data-umami-event="gravity-lead-open"]')).not.toBeNull();
    await act(async () => viewButton("list").click());
    expect(container.querySelector('figure svg[aria-label^="Lead projects"]')).toBeNull();
    expect(container.querySelectorAll('[data-variant="flagship"]')).toHaveLength(RANKING_PINS.length);
  });

  it("applies a map group through the existing event protocol and reveals filtered rows", async () => {
    await mount();
    await act(async () => viewButton("map").click());
    await act(async () => {
      window.dispatchEvent(new CustomEvent(GROUP_EVENT, { detail: "hardware-sim" }));
    });
    expect(pill("hardware-sim").getAttribute("aria-pressed")).toBe("true");
    expect(new URL(window.location.href).searchParams.get("group")).toBe("hardware-sim");
    expect(container.querySelector('figure svg[aria-label^="Lead projects"]')).toBeNull();
    expect(denseSlugs().sort()).toEqual(
      publicRanked
        .filter((p) => p.capability === "hardware-sim")
        .map((p) => p.slug)
        .sort()
    );
  });

  it("ignores the retired ?category= parameter", async () => {
    window.history.replaceState({}, "", "/projects?category=apps");
    await mount();
    expect(pill("all").getAttribute("aria-pressed")).toBe("true");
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