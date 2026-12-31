// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { capabilityMeta } from "@/data/capability-meta";
import { projectConfigs } from "@/data/projects";
import { rankProjects } from "@/lib/ranking";
import { toSphereProjects } from "@/lib/sphere-projects";
import ProjectSphere from "./ProjectSphere";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
const projects = toSphereProjects(rankProjects(projectConfigs));

function mockMedia(matchesFor: (q: string) => boolean) {
  window.matchMedia = ((q: string) => ({
    matches: matchesFor(q),
    media: q,
    addEventListener: () => {},
    removeEventListener: () => {},
  })) as unknown as typeof window.matchMedia;
}

describe("ProjectSphere motion", () => {
  let root: Root;
  let container: HTMLDivElement;
  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    vi.restoreAllMocks();
  });

  async function mount() {
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    await act(async () => {
      root.render(<ProjectSphere projects={projects} />);
    });
  }

  it("never starts the animation loop under reduced motion", async () => {
    mockMedia((q) => q.includes("prefers-reduced-motion"));
    const raf = vi.spyOn(window, "requestAnimationFrame");
    await mount();
    expect(raf).not.toHaveBeenCalled();
    const motionButton = container.querySelector<HTMLButtonElement>(
      ".project-sphere__motion"
    )!;
    expect(motionButton.disabled).toBe(true);
    expect(motionButton.textContent).toBe("Motion off");
  });

  it("starts the loop when motion is allowed", async () => {
    mockMedia(() => false);
    const raf = vi.spyOn(window, "requestAnimationFrame").mockImplementation(() => 1);
    await mount();
    expect(raf).toHaveBeenCalled();
  });

  it("pauses automatic motion and resumes it from the explicit control", async () => {
    mockMedia(() => false);
    let nextFrame = 0;
    const callbacks = new Map<number, FrameRequestCallback>();
    vi.spyOn(window, "requestAnimationFrame").mockImplementation((callback) => {
      const id = ++nextFrame;
      callbacks.set(id, callback);
      return id;
    });
    vi.spyOn(window, "cancelAnimationFrame").mockImplementation((id) => {
      callbacks.delete(id);
    });

    await mount();
    const runFrame = async (time: number) => {
      const pending = [...callbacks.values()];
      callbacks.clear();
      await act(async () => {
        for (const callback of pending) callback(time);
      });
    };

    const before = container
      .querySelector(".project-sphere__wire")!
      .getAttribute("d");
    await runFrame(performance.now() + 100);
    expect(
      container.querySelector(".project-sphere__wire")!.getAttribute("d")
    ).not.toBe(before);

    const motionButton = container.querySelector<HTMLButtonElement>(
      ".project-sphere__motion"
    )!;
    expect(motionButton.textContent).toBe("Pause motion");
    await act(async () => {
      motionButton.click();
    });
    expect(motionButton.textContent).toBe("Play motion");
    expect(motionButton.getAttribute("aria-pressed")).toBe("true");
    expect(callbacks.size).toBe(0);

    const paused = container
      .querySelector(".project-sphere__wire")!
      .getAttribute("d");
    await runFrame(performance.now() + 500);
    expect(
      container.querySelector(".project-sphere__wire")!.getAttribute("d")
    ).toBe(paused);

    await act(async () => {
      motionButton.click();
    });
    expect(motionButton.textContent).toBe("Pause motion");
    expect(motionButton.getAttribute("aria-pressed")).toBe("false");
    expect(callbacks.size).toBeGreaterThan(0);
    await runFrame(performance.now() + 1000);
    expect(
      container.querySelector(".project-sphere__wire")!.getAttribute("d")
    ).not.toBe(paused);
  });

  it("shows a dot's name on focus and hides it on blur", async () => {
    mockMedia((q) => q.includes("prefers-reduced-motion"));
    await mount();
    const dot = container.querySelector<SVGAElement>("a.project-sphere__dot")!;
    await act(async () => {
      dot.focus();
    });
    expect(container.querySelector(".project-sphere__label")?.textContent).toBe(projects.find((p) => dot.getAttribute("aria-label")!.startsWith(p.name))!.name);
    await act(async () => {
      dot.blur();
    });
    expect(container.querySelector(".project-sphere__label")).toBeNull();
  });

  it("updates a stable selected-project panel on focus", async () => {
    mockMedia((q) => q.includes("prefers-reduced-motion"));
    await mount();
    const dot = container.querySelector<SVGAElement>("a.project-sphere__dot")!;
    const project = projects.find((p) =>
      dot.getAttribute("aria-label")!.startsWith(p.name)
    )!;

    await act(async () => {
      dot.focus();
    });

    const panel = container.querySelector(".project-sphere__panel")!;
    expect(panel.textContent).toContain(project.name);
    expect(panel.textContent).toContain(project.outcome);
    expect(panel.textContent).toContain(
      capabilityMeta[project.capability].label
    );
    expect(panel.querySelector("a")?.getAttribute("href")).toBe(
      `/projects/${project.slug}`
    );

    await act(async () => {
      dot.blur();
    });
    expect(container.querySelector(".project-sphere__panel")?.textContent).toContain(
      project.name
    );
  });

  it("synchronizes legend filtering with dots and the grouped list", async () => {
    mockMedia((q) => q.includes("prefers-reduced-motion"));
    await mount();

    const button = container.querySelector<HTMLButtonElement>(
      '.project-sphere__legend-button[data-capability="evals-routing"]'
    )!;
    expect(button.getAttribute("aria-pressed")).toBe("false");

    await act(async () => {
      button.click();
    });

    expect(button.getAttribute("aria-pressed")).toBe("true");
    const dots = [
      ...container.querySelectorAll<SVGAElement>("a.project-sphere__dot"),
    ];
    const matching = dots.filter(
      (dot) => dot.getAttribute("data-capability") === "evals-routing"
    );
    const other = dots.filter(
      (dot) => dot.getAttribute("data-capability") !== "evals-routing"
    );
    expect(matching.length).toBeGreaterThan(0);
    expect(other.length).toBeGreaterThan(0);
    expect(
      matching.every((dot) => dot.getAttribute("data-filtered") === "false")
    ).toBe(true);
    expect(
      other.every((dot) => dot.getAttribute("data-filtered") === "true")
    ).toBe(true);

    const sections = [
      ...container.querySelectorAll<HTMLElement>(
        ".project-sphere__list section"
      ),
    ];
    expect(
      sections
        .filter(
          (section) =>
            section.getAttribute("data-capability") === "evals-routing"
        )
        .every((section) => !section.hidden)
    ).toBe(true);
    expect(
      sections
        .filter(
          (section) =>
            section.getAttribute("data-capability") !== "evals-routing"
        )
        .every((section) => section.hidden)
    ).toBe(true);
    expect(
      container.querySelector<HTMLDetailsElement>(
        ".project-sphere__details"
      )!.open
    ).toBe(true);

    await act(async () => {
      button.click();
    });

    expect(button.getAttribute("aria-pressed")).toBe("false");
    expect(
      dots.every((dot) => dot.getAttribute("data-filtered") === "false")
    ).toBe(true);
    expect(sections.every((section) => !section.hidden)).toBe(true);
  });

  it("clears a selected project when a legend filter excludes it", async () => {
    mockMedia((q) => q.includes("prefers-reduced-motion"));
    await mount();
    const dot = [
      ...container.querySelectorAll<SVGAElement>("a.project-sphere__dot"),
    ].find(
      (candidate) =>
        candidate.getAttribute("data-capability") !== "evals-routing"
    )!;
    const project = projects.find((candidate) =>
      dot.getAttribute("aria-label")!.startsWith(candidate.name)
    )!;

    await act(async () => {
      dot.focus();
    });
    expect(
      container.querySelector(".project-sphere__panel-title")?.textContent
    ).toBe(project.name);

    await act(async () => {
      container
        .querySelector<HTMLButtonElement>(
          '.project-sphere__legend-button[data-capability="evals-routing"]'
        )!
        .click();
    });

    expect(
      container.querySelector(".project-sphere__panel-title")?.textContent
    ).toBe("No project selected");
  });

  it("on touch, the real pointer sequence names the dot on the first tap and opens it on the second", async () => {
    mockMedia((q) => q.includes("prefers-reduced-motion") || q.includes("pointer: coarse"));
    await mount();
    const svg = container.querySelector("svg")!;
    const dot = container.querySelector<SVGAElement>("a.project-sphere__dot")!;
    const project = projects.find((candidate) =>
      dot.getAttribute("aria-label")!.startsWith(candidate.name)
    )!;
    const tap = async () => {
      const click = new MouseEvent("click", { bubbles: true, cancelable: true });
      await act(async () => {
        dot.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, pointerType: "touch" }));
        dot.dispatchEvent(new PointerEvent("pointerenter", { pointerType: "touch" }));
        svg.dispatchEvent(new PointerEvent("pointerleave", { pointerType: "touch" }));
        dot.dispatchEvent(click);
      });
      return click;
    };
    expect((await tap()).defaultPrevented).toBe(true);
    expect(container.querySelector(".project-sphere__label")).not.toBeNull();
    const panel = container.querySelector(".project-sphere__panel")!;
    expect(panel.textContent).toContain(project.name);
    expect(panel.textContent).toContain(project.outcome);
    expect(panel.querySelector("a")?.getAttribute("href")).toBe(
      `/projects/${project.slug}`
    );
    expect((await tap()).defaultPrevented).toBe(false);
  });

  it("keeps the compact variant's hidden list out of the tab order", async () => {
    mockMedia((q) => q.includes("prefers-reduced-motion"));
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    await act(async () => {
      root.render(<ProjectSphere projects={projects} variant="compact" />);
    });
    const hidden = container.querySelectorAll(".sr-only a");
    expect(hidden.length).toBe(projects.length);
    hidden.forEach((a) => expect(a.getAttribute("tabindex")).toBe("-1"));
  });
});
