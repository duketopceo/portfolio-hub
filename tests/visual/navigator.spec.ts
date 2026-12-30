import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test, type Locator, type Page } from "@playwright/test";
import { dropHttpsUpgradeFromDocuments, stubThirdParty } from "./stubs";

const navigatorPath = process.env.U12_NAVIGATOR_PATH ?? "/";

const viewports = [
  { name: "320px / 400% zoom", width: 320, height: 900 },
  { name: "phone", width: 390, height: 844 },
  { name: "tablet", width: 768, height: 1024 },
  { name: "desktop", width: 1440, height: 1000 },
] as const;

async function openNavigator(
  page: Page,
  viewport: { width: number; height: number } = { width: 1440, height: 1000 },
  engage = true,
) {
  await page.setViewportSize(viewport);
  const response = await page.goto(navigatorPath, {
    waitUntil: "networkidle",
  });
  expect(response?.status()).toBeLessThan(400);
  const orbit = page.locator("[data-capability-orbit]");
  await expect(orbit).toBeVisible();
  if (!engage) return;
  // The real scene is progressive enhancement and auto-loads when visible.
  // Engage the navigator so hover-based scenarios have a deterministic
  // pointer origin. The SSR test above covers the static fallback.
  // Move away afterward so a stationary hover cannot reopen a dismissed
  // preview during keyboard and touch interactions.
  await orbit.hover({ force: true });
  await page.mouse.move(0, 0);
}

async function loadedScripts(page: Page): Promise<string[]> {
  return page.evaluate(() =>
    performance
      .getEntriesByType("resource")
      .map((entry) => entry.name)
      .filter((url) => url.endsWith(".js")),
  );
}

function localScriptContains(url: string, marker: string): boolean {
  const pathname = new URL(url).pathname;
  if (!pathname.startsWith("/_next/")) return false;
  const file = join(process.cwd(), ".next", pathname.slice("/_next/".length));
  return existsSync(file) && readFileSync(file, "utf8").includes(marker);
}

async function expectLiveScene(page: Page) {
  const scene = page.locator('[data-tree="scene"]');
  await expect(scene).toHaveAttribute("aria-hidden", "false", {
    timeout: 20_000,
  });
  expect(await scene.evaluate((node) => node.hasAttribute("inert"))).toBe(
    false,
  );
  await expect(page.locator('[data-tree="fallback"]')).toBeHidden();
  await expect(page.locator("[data-orbit-group]")).toHaveCount(7);
}

interface CanvasContributionSample {
  width: number;
  height: number;
  changed: number;
  lit: number;
  distinct: number;
}

/**
 * Compare the canvas clip with and without the canvas composited. DOM labels
 * and page background cancel out; only visible WebGL output remains. Keeping
 * the canvas hidden for both captures is the negative control and must fail.
 */
async function sampleCanvasContribution(
  page: Page,
  canvas: Locator,
  keepHidden = false,
): Promise<CanvasContributionSample> {
  const previousOpacity = await canvas.evaluate(
    (node) => (node as HTMLElement).style.opacity,
  );
  // Freeze the moving page behind the canvas so only WebGL output differs.
  const isolation = await page.addStyleTag({
    content: `
      .cosmic-bg,
      [data-capability-orbit] .scene-overlay {
        visibility: hidden !important;
      }
      html,
      body {
        background: #000 !important;
      }
    `,
  });
  try {
    await canvas.evaluate((node) => {
      (node as HTMLElement).style.opacity = "0";
    });
    const baseline = (await canvas.screenshot()).toString("base64");
    if (!keepHidden) {
      await canvas.evaluate((node, value) => {
        (node as HTMLElement).style.opacity = value;
      }, previousOpacity);
    }
    const current = (await canvas.screenshot()).toString("base64");
    return await page.evaluate(
      async ({ baseline, current }) => {
        const decode = async (encoded: string) => {
          const image = new Image();
          image.src = `data:image/png;base64,${encoded}`;
          await image.decode();
          const surface = document.createElement("canvas");
          surface.width = image.naturalWidth;
          surface.height = image.naturalHeight;
          const context = surface.getContext("2d");
          if (!context) return null;
          context.drawImage(image, 0, 0);
          return {
            width: surface.width,
            height: surface.height,
            pixels: context.getImageData(0, 0, surface.width, surface.height)
              .data,
          };
        };
        const [hidden, visible] = await Promise.all([
          decode(baseline),
          decode(current),
        ]);
        if (
          !hidden ||
          !visible ||
          hidden.width !== visible.width ||
          hidden.height !== visible.height
        ) {
          return { width: 0, height: 0, changed: 0, lit: 0, distinct: 0 };
        }
        let changed = 0;
        let lit = 0;
        const colors = new Set<number>();
        for (let index = 0; index < hidden.pixels.length; index += 4 * 97) {
          const red = hidden.pixels[index];
          const green = hidden.pixels[index + 1];
          const blue = hidden.pixels[index + 2];
          const visibleRed = visible.pixels[index];
          const visibleGreen = visible.pixels[index + 1];
          const visibleBlue = visible.pixels[index + 2];
          const delta =
            Math.abs(visibleRed - red) +
            Math.abs(visibleGreen - green) +
            Math.abs(visibleBlue - blue);
          if (delta <= 12) continue;
          changed += 1;
          if (visibleRed + visibleGreen + visibleBlue > 30) lit += 1;
          colors.add(
            ((visibleRed >> 3) << 10) |
              ((visibleGreen >> 3) << 5) |
              (visibleBlue >> 3),
          );
        }
        return {
          width: hidden.width,
          height: hidden.height,
          changed,
          lit,
          distinct: colors.size,
        };
      },
      { baseline, current },
    );
  } finally {
    await canvas.evaluate((node, value) => {
      (node as HTMLElement).style.opacity = value;
    }, previousOpacity);
    await isolation.evaluate((node) => (node as HTMLElement).remove());
  }
}

async function expectNoHorizontalOverflow(page: Page) {
  const overflow = await page.evaluate(
    () =>
      document.documentElement.scrollWidth -
      document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(1);
}

async function expectInsideViewport(page: Page, locator: Locator) {
  const box = await locator.boundingBox();
  const viewport = page.viewportSize();
  expect(box).not.toBeNull();
  expect(viewport).not.toBeNull();
  if (!box || !viewport) return;
  expect(box.x).toBeGreaterThanOrEqual(-1);
  expect(box.y).toBeGreaterThanOrEqual(-1);
  expect(box.x + box.width).toBeLessThanOrEqual(viewport.width + 1);
  expect(box.y + box.height).toBeLessThanOrEqual(viewport.height + 1);
}

async function expectPreviewContainedInStage(page: Page, label: string) {
  const stageBox = await page.locator("[data-orbit-ring]").boundingBox();
  const previewBox = await page
    .locator("[data-repository-preview]")
    .boundingBox();
  expect(stageBox, label).not.toBeNull();
  expect(previewBox, label).not.toBeNull();
  if (!stageBox || !previewBox) return;
  expect(previewBox.x, label).toBeGreaterThanOrEqual(stageBox.x - 1);
  expect(previewBox.y, label).toBeGreaterThanOrEqual(stageBox.y - 1);
  expect(previewBox.x + previewBox.width, label).toBeLessThanOrEqual(
    stageBox.x + stageBox.width + 1,
  );
  expect(previewBox.y + previewBox.height, label).toBeLessThanOrEqual(
    stageBox.y + stageBox.height + 1,
  );
}

async function expectTargetSize(locator: Locator) {
  const box = await locator.boundingBox();
  expect(box).not.toBeNull();
  if (!box) return;
  expect(box.width).toBeGreaterThanOrEqual(44);
  expect(box.height).toBeGreaterThanOrEqual(44);
}

async function expectSettledBox(locator: Locator) {
  let previous = await locator.boundingBox();
  await expect
    .poll(
      async () => {
        await locator.page().waitForTimeout(100);
        const next = await locator.boundingBox();
        if (!previous || !next) return Number.POSITIVE_INFINITY;
        const delta = Math.hypot(next.x - previous.x, next.y - previous.y);
        previous = next;
        return delta;
      },
      { timeout: 5_000 },
    )
    .toBeLessThan(0.5);
}

async function anchorCenter(page: Page, selector: string) {
  const anchor = page.locator(selector);
  await expect(anchor).toHaveCount(1);
  const box = await anchor.boundingBox();
  if (!box) throw new Error(`missing anchor bounds for ${selector}`);
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

/**
 * Software GL updates Three.js bodies at 10 fps, so a sampled coordinate can
 * go stale between frames. Re-target the rendered surface until the state
 * driven by its raycast hit settles.
 */
async function hoverPlanet(page: Page, groupId: string) {
  const group = page.locator(`[data-orbit-group="${groupId}"]`);
  await expect(async () => {
    const point = await anchorCenter(page, `[data-planet-anchor="${groupId}"]`);
    await page.mouse.move(point.x, point.y);
    await expect(group).toHaveAttribute("aria-expanded", "true", {
      timeout: 1_000,
    });
  }).toPass({ timeout: 15_000 });
  return group;
}

async function hoverUntilPreview(page: Page, slug: string) {
  const preview = page.locator("[data-repository-preview]");
  await expect(async () => {
    const point = await anchorCenter(page, `[data-moon-anchor="${slug}"]`);
    await page.mouse.move(point.x - 1, point.y);
    await page.mouse.move(point.x, point.y);
    await expect(preview).toBeVisible({ timeout: 1_000 });
  }).toPass({ timeout: 15_000 });
  return preview;
}

async function measureMarkerLanes(page: Page) {
  return page.locator("[data-orbit-ring]").evaluate((stage) => {
    const stageRect = stage.getBoundingClientRect();
    const markers = [
      ...document.querySelectorAll<HTMLElement>("[data-marker-anchor]"),
    ]
      .filter(
        (node) =>
          !node.hidden &&
          node.dataset.markerDimmed !== "true" &&
          node.getClientRects().length > 0,
      )
      .map((node) => {
        const rect = node.getBoundingClientRect();
        return {
          key: node.dataset.markerAnchor ?? "",
          left: rect.left,
          right: rect.right,
          top: rect.top,
          bottom: rect.bottom,
        };
      });
    const overlaps: string[] = [];
    for (let index = 0; index < markers.length; index += 1) {
      for (let other = index + 1; other < markers.length; other += 1) {
        const a = markers[index];
        const b = markers[other];
        if (
          a.left < b.right &&
          a.right > b.left &&
          a.top < b.bottom &&
          a.bottom > b.top
        ) {
          overlaps.push(`${a.key} / ${b.key}`);
        }
      }
    }
    const outside = markers
      .filter(
        (marker) =>
          marker.left < stageRect.left + 8 ||
          marker.right > stageRect.right - 8 ||
          marker.top < stageRect.top + 8 ||
          marker.bottom > stageRect.bottom - 8,
      )
      .map((marker) => marker.key);
    return {
      overlaps,
      outside,
      stage: {
        left: stageRect.left,
        right: stageRect.right,
        top: stageRect.top,
        bottom: stageRect.bottom,
      },
      markers,
    };
  });
}

async function expectClearMarkerLanes(page: Page, label: string) {
  await expect
    .poll(
      async () => {
        const state = await measureMarkerLanes(page);
        return {
          overlaps: state.overlaps,
          outside: state.outside,
        };
      },
      { message: label, timeout: 10_000 },
    )
    .toEqual({ overlaps: [], outside: [] });
}

async function expectHorizontalMarkers(page: Page) {
  const markers = await page
    .locator("[data-marker-anchor]")
    .evaluateAll((nodes) =>
      nodes
        .filter(
          (node) =>
            !(node as HTMLElement).hidden &&
            (node as HTMLElement).dataset.markerDimmed !== "true" &&
            (node as HTMLElement).getClientRects().length > 0,
        )
        .map((node) => {
          const rect = node.getBoundingClientRect();
          return {
            key: (node as HTMLElement).dataset.markerAnchor ?? "",
            width: rect.width,
            height: rect.height,
            overflowWrap: getComputedStyle(node).overflowWrap,
          };
        }),
    );
  expect(markers.length).toBeGreaterThan(0);
  for (const marker of markers) {
    expect(marker.width, marker.key).toBeGreaterThanOrEqual(44);
    expect(marker.width, marker.key).toBeGreaterThanOrEqual(marker.height);
    expect(marker.overflowWrap, marker.key).not.toBe("anywhere");
  }
}

async function focusFirstGroupAndMoon(page: Page) {
  const group = page.locator("[data-orbit-group]").first();
  await group.focus();
  await expect(group).toHaveAttribute("aria-expanded", "true");
  const moon = page.locator("[data-orbit-moon]").first();
  await moon.focus();
  await expect(page.locator("[data-repository-preview]")).toBeVisible();
  return { group, moon };
}

test.describe("Capability navigator acceptance", () => {
  test.beforeEach(async ({ page }) => {
    await stubThirdParty(page);
    await dropHttpsUpgradeFromDocuments(page);
  });

  test("SSR exposes seven groups, 35 repositories, one fallback, and no canvas", async ({
    page,
  }) => {
    const response = await page.request.get(navigatorPath);
    expect(response.status()).toBeLessThan(400);
    const html = await response.text();
    const navigator =
      html.match(
        /<section[^>]*data-capability-orbit[\s\S]*?<\/section>/,
      )?.[0] ?? "";

    expect(navigator).not.toBe("");
    expect(navigator.match(/data-focus-key="repository:/g)).toHaveLength(35);
    expect(navigator.match(/data-fallback-group=/g)).toHaveLength(7);
    expect(navigator.match(/data-tree="fallback"/g)).toHaveLength(1);
    expect(navigator).not.toContain("<canvas");
  });

  test("hydrates one live canvas, aria-hides it, and keeps the fallback inert", async ({
    page,
  }) => {
    await openNavigator(page);
    await expectLiveScene(page);

    const canvas = page.locator("[data-capability-orbit] canvas");
    await expect(canvas).toHaveCount(1);
    await expect(canvas).toHaveAttribute("aria-hidden", "true");
    const fallback = page.locator('[data-tree="fallback"]');
    expect(await fallback.evaluate((node) => node.hasAttribute("inert"))).toBe(
      true,
    );
  });

  test("loads the scene when the orbit is visible without engagement", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 1000 });
    await page.goto(navigatorPath, { waitUntil: "networkidle" });
    await expectLiveScene(page);
    await expect
      .poll(async () =>
        (await loadedScripts(page)).some((url) =>
          localScriptContains(url, "preserveDrawingBuffer"),
        ),
      )
      .toBe(true);
  });

  test("keeps scene chunks lazy while the orbit is offscreen, then loads on engagement", async ({
    page,
  }) => {
    await page.addInitScript(() => {
      const Native = window.IntersectionObserver;
      class DeferredOrbitObserver {
        private readonly native: IntersectionObserver;
        readonly root = null;
        readonly rootMargin = "";
        readonly thresholds: readonly number[] = [];
        constructor(callback: IntersectionObserverCallback) {
          this.native = new Native(callback);
        }
        observe(target: Element) {
          if (target.matches("[data-capability-orbit]")) return;
          this.native.observe(target);
        }
        unobserve(target: Element) {
          this.native.unobserve(target);
        }
        disconnect() {
          this.native.disconnect();
        }
        takeRecords(): IntersectionObserverEntry[] {
          return this.native.takeRecords();
        }
      }
      Object.defineProperty(window, "IntersectionObserver", {
        configurable: true,
        value: DeferredOrbitObserver,
      });
    });
    await page.setViewportSize({ width: 1440, height: 1000 });
    await page.goto(navigatorPath, { waitUntil: "networkidle" });
    const initialScripts = await loadedScripts(page);
    expect(
      initialScripts.some((url) =>
        localScriptContains(url, "preserveDrawingBuffer"),
      ),
    ).toBe(false);

    const orbit = page.locator("[data-capability-orbit]");
    await orbit.hover({ force: true });
    await expectLiveScene(page);

    await expect
      .poll(async () => {
        const scripts = await loadedScripts(page);
        return scripts.some(
          (url) =>
            !initialScripts.includes(url) &&
            localScriptContains(url, "preserveDrawingBuffer"),
        );
      })
      .toBe(true);
  });

  test("renders nonblank WebGL pixels without preserving the drawing buffer", async ({
    page,
  }) => {
    await openNavigator(page);
    await expectLiveScene(page);
    const canvas = page.locator("[data-capability-orbit] canvas");

    const context = await canvas.evaluate((node: HTMLCanvasElement) => {
      const gl =
        node.getContext("webgl2") ??
        (node.getContext("webgl") as WebGLRenderingContext | null);
      if (!gl) return null;
      return {
        width: gl.drawingBufferWidth,
        height: gl.drawingBufferHeight,
        preserveDrawingBuffer: gl.getContextAttributes()?.preserveDrawingBuffer,
      };
    });
    expect(context).not.toBeNull();
    expect(context?.width).toBeGreaterThan(0);
    expect(context?.height).toBeGreaterThan(0);
    expect(context?.preserveDrawingBuffer).toBe(false);

    // With preserveDrawingBuffer off, readPixels after compositing is empty.
    // Compare the composited canvas against a hidden-canvas control instead:
    // DOM labels and page background cancel out, leaving only WebGL output.
    let sample: CanvasContributionSample = {
      width: 0,
      height: 0,
      changed: 0,
      lit: 0,
      distinct: 0,
    };
    await expect
      .poll(
        async () => {
          sample = await sampleCanvasContribution(page, canvas);
          return (
            sample.width > 0 &&
            sample.height > 0 &&
            sample.changed > 0 &&
            sample.lit > 0 &&
            sample.distinct > 1
          );
        },
        { timeout: 20_000 },
      )
      .toBe(true);

    expect(sample.width).toBeGreaterThan(0);
    expect(sample.height).toBeGreaterThan(0);
    expect(sample.changed).toBeGreaterThan(0);
    expect(sample.lit).toBeGreaterThan(0);
    expect(sample.distinct).toBeGreaterThan(1);

    const hiddenControl = await sampleCanvasContribution(page, canvas, true);
    expect(hiddenControl).toMatchObject({
      width: sample.width,
      height: sample.height,
      changed: 0,
    });
  });

  test("keeps keyboard focus when the lazy scene takes over", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 1000 });
    await page.goto(navigatorPath, { waitUntil: "networkidle" });

    let focusKey: string | null = null;
    for (let index = 0; index < 40; index += 1) {
      await page.keyboard.press("Tab");
      focusKey = await page.evaluate(
        () => document.activeElement?.getAttribute("data-focus-key") ?? null,
      );
      if (focusKey?.startsWith("group:")) break;
    }
    expect(focusKey).toMatch(/^group:/);

    await expectLiveScene(page);
    const sceneTarget = page.locator(
      `[data-tree="scene"] [data-focus-key="${focusKey}"]`,
    );
    await expect(sceneTarget).toBeFocused();
    await expect(
      page.locator(`[data-tree="fallback"] [data-focus-key="${focusKey}"]`),
    ).not.toBeFocused();
  });

  test("supports roving groups, Tab to moons, pinning, and one-level Escape", async ({
    page,
  }) => {
    await openNavigator(page);
    await expectLiveScene(page);

    const firstGroup = page.locator("[data-orbit-group]").first();
    const secondGroup = page.locator("[data-orbit-group]").nth(1);
    await firstGroup.focus();
    await expect(firstGroup).toHaveAttribute("aria-expanded", "true");
    await expect(firstGroup).toHaveAttribute("tabindex", "0");
    await expect(secondGroup).toHaveAttribute("tabindex", "-1");

    await page.keyboard.press("ArrowRight");
    await expect(secondGroup).toBeFocused();
    await expect(secondGroup).toHaveAttribute("tabindex", "0");
    await page.keyboard.press("Home");
    await expect(firstGroup).toBeFocused();
    await page.keyboard.press("End");
    await expect(page.locator("[data-orbit-group]").last()).toBeFocused();
    await page.keyboard.press("Home");

    await page.keyboard.press("Tab");
    const firstMoon = page.locator("[data-orbit-moon]").first();
    await expect(firstMoon).toBeFocused();
    const slug = await firstMoon.getAttribute("data-orbit-moon");
    await page.keyboard.press("Enter");

    const preview = page.locator("[data-repository-preview]");
    await expect(preview).toBeVisible();
    await expect(preview).toHaveAttribute("data-preview-pinned", "true");
    await expect(
      page.locator(`[data-focus-key="preview:${slug}"]`),
    ).toBeFocused();

    await page.keyboard.press("Escape");
    await expect(preview).toHaveCount(0);
    await expect(firstMoon).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(firstGroup).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(page.locator("[data-orbit-ring]")).toBeFocused();
  });

  test("keeps a hovered planet under the pointer without opening a preview", async ({
    page,
  }) => {
    await openNavigator(page, { width: 1300, height: 829 });
    await expectLiveScene(page);
    await page.getByRole("button", { name: "Pause motion" }).click();
    // Damping finishes shortly after the pause click; wait for the orbit itself
    // to stop before capturing the pointer target.
    await page.waitForTimeout(1_000);

    await expect(page.locator("[data-planet-hotspot]")).toHaveCount(0);
    const group = await hoverPlanet(page, "evals-routing");
    await expect(group).toHaveAttribute("aria-expanded", "true");
    await page.waitForTimeout(800);
    await expectSettledBox(
      page.locator(`[data-planet-anchor="evals-routing"]`),
    );

    await page.waitForTimeout(500);
    await expect(page.locator("[data-repository-preview]")).toHaveCount(0);

    // The pointer stayed on the planet center while focus zoomed in. A
    // stationary pointer must not trigger a revealed moon underneath it.
    const moon = page.locator("[data-orbit-moon]").first();
    await expect(moon).toBeVisible();
    const slug = await moon.getAttribute("data-orbit-moon");
    expect(slug).toBeTruthy();
    if (!slug) return;
    await hoverUntilPreview(page, slug);
    await expectPreviewContainedInStage(page, "1300px group hover preview");
  });

  test("keeps a hovered planet's moons reachable across empty space", async ({
    page,
  }) => {
    await openNavigator(page);
    await expectLiveScene(page);

    await page.getByRole("button", { name: "Pause motion" }).click();
    await hoverPlanet(page, "evals-routing");

    const moon = page.locator("[data-orbit-moon]").first();
    await expect(moon).toBeVisible();
    const slug = await moon.getAttribute("data-orbit-moon");
    expect(slug).toBeTruthy();
    if (!slug) return;

    // Camera/rig damping keeps moving markers briefly after activation. Wait
    // for the moon's path to settle before sampling its center.
    await expectSettledBox(moon);

    const planetPoint = await anchorCenter(
      page,
      `[data-planet-anchor="evals-routing"]`,
    );
    const moonPoint = await anchorCenter(page, `[data-moon-anchor="${slug}"]`);

    // The moon's orbit can sit far from its planet. Travel through the empty
    // stage between them; the moon must stay mounted until the pointer arrives.
    await page.mouse.move(planetPoint.x, planetPoint.y);
    await page.mouse.move(moonPoint.x, moonPoint.y, { steps: 30 });

    await expect(moon).toBeVisible();
    await hoverUntilPreview(page, slug);
  });

  test("hovering marker labels does not replace the rendered body targets", async ({
    page,
  }) => {
    await openNavigator(page);
    await expectLiveScene(page);
    await page.getByRole("button", { name: "Pause motion" }).click();

    const groupId = "hardware-sim";
    const group = page.locator(`[data-orbit-group="${groupId}"]`);
    await expectSettledBox(group);
    const labelBox = await group.boundingBox();
    expect(labelBox).not.toBeNull();
    if (!labelBox) return;

    await page.mouse.move(
      labelBox.x + labelBox.width / 2,
      labelBox.y + labelBox.height / 2,
    );
    await page.waitForTimeout(300);
    await expect(group).toHaveAttribute("aria-expanded", "false");
    await expect(page.locator("[data-repository-preview]")).toHaveCount(0);

    await hoverPlanet(page, groupId);
    await expect(group).toHaveAttribute("aria-expanded", "true");
    const moon = page.locator("[data-orbit-moon]").first();
    await expect(moon).toBeVisible();
    const slug = await moon.getAttribute("data-orbit-moon");
    expect(slug).toBeTruthy();
    if (!slug) return;
    await expectSettledBox(moon);
    const moonLabelBox = await moon.boundingBox();
    expect(moonLabelBox).not.toBeNull();
    if (!moonLabelBox) return;

    await page.mouse.move(
      moonLabelBox.x + moonLabelBox.width / 2,
      moonLabelBox.y + moonLabelBox.height / 2,
    );
    await page.waitForTimeout(300);
    await expect(page.locator("[data-repository-preview]")).toHaveCount(0);

    await hoverUntilPreview(page, slug);
    await expect(page.locator("[data-repository-preview]")).toBeVisible();
  });

  test("pins a hovered moon by clicking its rendered body", async ({
    page,
  }) => {
    await openNavigator(page);
    await expectLiveScene(page);

    await hoverPlanet(page, "evals-routing");
    const moon = page.locator("[data-orbit-moon]").first();
    await expect(moon).toBeVisible();
    const slug = await moon.getAttribute("data-orbit-moon");
    expect(slug).toBeTruthy();
    if (!slug) return;
    await expectSettledBox(moon);
    const preview = await hoverUntilPreview(page, slug);

    await expect(async () => {
      const point = await anchorCenter(page, `[data-moon-anchor="${slug}"]`);
      await page.mouse.move(point.x - 1, point.y);
      await page.mouse.move(point.x, point.y);
      await expect(preview).toBeVisible({ timeout: 1_000 });
      await page.mouse.click(point.x, point.y);
      await expect(preview).toHaveAttribute("data-preview-pinned", "true", {
        timeout: 1_000,
      });
    }).toPass({ timeout: 15_000 });
  });

  test("keeps a relocated hover preview reachable from its moon", async ({
    page,
  }) => {
    await openNavigator(page);
    await expectLiveScene(page);

    await page.getByRole("button", { name: "Pause motion" }).click();
    await hoverPlanet(page, "evals-routing");
    const moon = page.locator("[data-orbit-moon]").first();
    await expect(moon).toBeVisible();
    const slug = await moon.getAttribute("data-orbit-moon");
    expect(slug).toBeTruthy();
    if (!slug) return;
    await expectSettledBox(moon);

    const preview = await hoverUntilPreview(page, slug);
    await expectPreviewContainedInStage(page, "relocated preview");
    const moonPoint = await anchorCenter(page, `[data-moon-anchor="${slug}"]`);
    const previewBox = await preview.boundingBox();
    expect(previewBox).not.toBeNull();
    if (!previewBox) return;

    await page.mouse.move(moonPoint.x, moonPoint.y);
    await page.mouse.move(
      previewBox.x + previewBox.width / 2,
      previewBox.y + previewBox.height / 2,
      { steps: 24 },
    );

    await expect(preview).toBeVisible();
  });

  test("keeps a marker clickable when a hover preview covers it", async ({
    page,
  }) => {
    await openNavigator(page);
    await expectLiveScene(page);

    await page.getByRole("button", { name: "Pause motion" }).click();
    const group = page.locator("[data-orbit-group]").first();
    await group.focus();
    await expect(group).toHaveAttribute("aria-expanded", "true");
    const moon = page.locator("[data-orbit-moon]").first();
    await expect(moon).toBeVisible();
    await moon.focus();

    const preview = page.locator("[data-repository-preview]");
    await expect(preview).toBeVisible();
    await expectPreviewContainedInStage(page, "focused moon preview");
    await expectSettledBox(preview);
    const previewBox = await preview.boundingBox();
    const stageBox = await page.locator("[data-orbit-ring]").boundingBox();
    expect(previewBox).not.toBeNull();
    expect(stageBox).not.toBeNull();
    if (!previewBox || !stageBox) return;

    // A marker under the card must remain the hit target. The preview body is
    // pointer-transparent; only its action controls receive pointer events.
    await page.evaluate(
      ({ left, top }) => {
        const stage = document.querySelector<HTMLElement>("[data-orbit-ring]");
        if (!stage) throw new Error("missing orbit stage");
        const probe = document.createElement("button");
        probe.id = "preview-pointer-probe";
        probe.type = "button";
        probe.textContent = "probe";
        Object.assign(probe.style, {
          position: "absolute",
          left: `${left}px`,
          top: `${top}px`,
          width: "44px",
          height: "44px",
        });
        probe.addEventListener("click", () => {
          probe.dataset.clicked = "true";
        });
        stage.appendChild(probe);
      },
      {
        left: previewBox.x + previewBox.width / 2 - stageBox.x - 22,
        top: previewBox.y + previewBox.height / 2 - stageBox.y - 22,
      },
    );

    const probe = page.locator("#preview-pointer-probe");
    const probeBox = await probe.boundingBox();
    expect(probeBox).not.toBeNull();
    if (!probeBox) return;

    await page.mouse.click(
      probeBox.x + probeBox.width / 2,
      probeBox.y + probeBox.height / 2,
    );

    await expect(probe).toHaveAttribute("data-clicked", "true");
  });

  test("pins without hover dismissal and restores the invoking moon from Close", async ({
    page,
  }) => {
    await openNavigator(page);
    await expectLiveScene(page);

    const firstGroup = page.locator("[data-orbit-group]").first();
    await firstGroup.focus();
    const firstMoon = page.locator("[data-orbit-moon]").first();
    await firstMoon.focus();
    const preview = page.locator("[data-repository-preview]");
    await expect(preview).toBeVisible();
    await expect(preview).not.toHaveAttribute("data-preview-pinned", "true");

    await firstMoon.click({ force: true });
    await expect(preview).toHaveAttribute("data-preview-pinned", "true");
    const focusedBeforeHover = await page.evaluate(() =>
      document.activeElement?.getAttribute("data-focus-key"),
    );

    const anotherPlanet = await anchorCenter(
      page,
      `[data-planet-anchor="desktop-devtools"]`,
    );
    await page.mouse.move(anotherPlanet.x, anotherPlanet.y);
    await page.mouse.move(4, 4);
    await expect(preview).toBeVisible();
    await expect(preview).toHaveAttribute("data-preview-pinned", "true");
    expect(
      await page.evaluate(() =>
        document.activeElement?.getAttribute("data-focus-key"),
      ),
    ).toBe(focusedBeforeHover);

    await page.getByRole("button", { name: "Close", exact: true }).click();
    await expect(preview).toHaveCount(0);
    await expect(firstMoon).toBeFocused();
  });

  test.describe("touch", () => {
    test.use({ hasTouch: true });

    test("touch taps pin the preview and Close restores the moon", async ({
      page,
    }) => {
      await openNavigator(page, { width: 390, height: 844 }, false);
      await expectLiveScene(page);
      await page.getByRole("button", { name: "Pause motion" }).click();
      await page.waitForTimeout(1_000);

      const group = page.locator("[data-orbit-group]").first();
      await expect(group).toBeVisible();
      await group.scrollIntoViewIfNeeded();
      await expectSettledBox(group);
      await group.tap({ force: true });

      const moon = page.locator("[data-orbit-moon]").first();
      await expect(moon).toBeVisible();
      await moon.scrollIntoViewIfNeeded();
      await expectSettledBox(moon);
      await moon.tap({ force: true });

      const preview = page.locator("[data-repository-preview]");
      await expect(preview).toBeVisible();
      await expect(preview).toHaveAttribute("data-preview-pinned", "true");

      await page.getByRole("button", { name: "Close", exact: true }).tap();
      await expect(preview).toHaveCount(0);
    });

    test("touch taps on rendered planets and moons pin the preview", async ({
      page,
    }) => {
      await openNavigator(page, { width: 390, height: 844 }, false);
      await expectLiveScene(page);
      await page.getByRole("button", { name: "Pause motion" }).click();
      await page.waitForTimeout(1_000);

      const group = page.locator('[data-orbit-group="evals-routing"]');
      await expect(group).toBeVisible();
      await page
        .locator('[data-planet-anchor="evals-routing"]')
        .scrollIntoViewIfNeeded();
      await expect(async () => {
        const point = await anchorCenter(
          page,
          '[data-planet-anchor="evals-routing"]',
        );
        await page.touchscreen.tap(point.x, point.y);
        await expect(group).toHaveAttribute("aria-expanded", "true", {
          timeout: 1_000,
        });
      }).toPass({ timeout: 15_000 });

      const moon = page.locator("[data-orbit-moon]").first();
      await expect(moon).toBeVisible();
      await expectSettledBox(moon);
      const slug = await moon.getAttribute("data-orbit-moon");
      expect(slug).toBeTruthy();
      if (!slug) return;
      await page
        .locator(`[data-moon-anchor="${slug}"]`)
        .scrollIntoViewIfNeeded();

      const preview = page.locator("[data-repository-preview]");
      await expect(async () => {
        const point = await anchorCenter(page, `[data-moon-anchor="${slug}"]`);
        await page.touchscreen.tap(point.x, point.y);
        await expect(preview).toHaveAttribute("data-preview-pinned", "true", {
          timeout: 1_000,
        });
      }).toPass({ timeout: 15_000 });

      await page.getByRole("button", { name: "Close", exact: true }).tap();
      await expect(preview).toHaveCount(0);
    });
  });

  for (const viewport of [
    { name: "wide desktop", width: 1623, height: 981 },
    { name: "short laptop", width: 1328, height: 784 },
  ]) {
    test(`fills the stage and keeps the focused moon visible at ${viewport.name}`, async ({
      page,
    }) => {
      await openNavigator(page, viewport);
      await expectLiveScene(page);

      const stage = await page.locator("[data-orbit-ring]").boundingBox();
      expect(stage).not.toBeNull();
      if (!stage) return;
      expect(stage.x).toBeLessThanOrEqual(1);
      expect(stage.width).toBeGreaterThanOrEqual(viewport.width - 1);
      expect(stage.height).toBeGreaterThanOrEqual(576);

      const group = page.locator('[data-orbit-group="hardware-sim"]');
      await group.focus();
      const moon = page
        .locator("[data-orbit-moon]")
        .filter({ hasText: "RTS-Skyrim" })
        .first();
      await moon.focus();
      const preview = page.locator("[data-repository-preview]");
      await expect(preview).toBeVisible();
      await expectPreviewContainedInStage(page, "focused moon preview");

      await expect
        .poll(async () => {
          const previewBox = await preview.boundingBox();
          const moonBox = await moon.boundingBox();
          if (!previewBox || !moonBox) return true;
          return (
            previewBox.x < moonBox.x + moonBox.width &&
            previewBox.x + previewBox.width > moonBox.x &&
            previewBox.y < moonBox.y + moonBox.height &&
            previewBox.y + previewBox.height > moonBox.y
          );
        })
        .toBe(false);
    });
  }

  for (const responsive of [
    {
      name: "small phone",
      width: 320,
      height: 700,
      minStage: 416,
      maxStage: 416,
      shortGuide: true,
      singleActionRow: true,
    },
    {
      name: "phone",
      width: 390,
      height: 844,
      minStage: 438,
      maxStage: 438,
      shortGuide: true,
      singleActionRow: true,
    },
    {
      name: "tablet",
      width: 768,
      height: 1024,
      minStage: 576,
      maxStage: 576,
      shortGuide: true,
      singleActionRow: true,
    },
    {
      name: "desktop",
      width: 1440,
      height: 1000,
      minStage: 576,
      maxStage: 736,
      shortGuide: false,
      singleActionRow: true,
    },
    {
      name: "landscape phone",
      width: 844,
      height: 390,
      minStage: 272,
      maxStage: 320,
      shortGuide: true,
      singleActionRow: true,
    },
    {
      name: "small landscape phone",
      width: 667,
      height: 375,
      minStage: 272,
      maxStage: 272,
      shortGuide: true,
      singleActionRow: true,
    },
  ]) {
    test(`scales the orbit for ${responsive.name}`, async ({ page }) => {
      await openNavigator(
        page,
        { width: responsive.width, height: responsive.height },
        false,
      );
      await expectLiveScene(page);
      await expectNoHorizontalOverflow(page);

      const stage = await page.locator("[data-orbit-ring]").boundingBox();
      expect(stage).not.toBeNull();
      if (!stage) return;
      expect(stage.height).toBeGreaterThanOrEqual(responsive.minStage);
      expect(stage.height).toBeLessThanOrEqual(responsive.maxStage);
      expect(stage.y).toBeLessThan(responsive.height * 0.75);

      const guide = page.locator("[data-capability-orbit] p").first();
      const guideText = await guide.innerText();
      if (responsive.shortGuide) {
        expect(guideText).toContain("Tap a planet");
      } else {
        expect(guideText).toContain("Seven capability groups");
      }

      const actions = page.locator(".home-hero__actions .detail-cta");
      await expect(actions).toHaveCount(3);
      const actionBoxes = await actions.evaluateAll((nodes) =>
        nodes.map((node) => {
          const rect = node.getBoundingClientRect();
          return { top: rect.top, height: rect.height };
        }),
      );
      for (const box of actionBoxes) {
        expect(box.height).toBeGreaterThanOrEqual(44);
      }
      if (responsive.singleActionRow) {
        const tops = actionBoxes.map((box) => box.top);
        expect(Math.max(...tops) - Math.min(...tops)).toBeLessThanOrEqual(1);
      }

      const markerBounds = await page.evaluate(() => {
        const stageRect = document
          .querySelector("[data-orbit-ring]")!
          .getBoundingClientRect();
        const markers = [
          ...document.querySelectorAll<HTMLElement>("[data-marker-anchor]"),
        ]
          .filter(
            (marker) =>
              !marker.hidden &&
              marker.dataset.markerDimmed !== "true" &&
              marker.getClientRects().length > 0,
          )
          .map((marker) => {
            const rect = marker.getBoundingClientRect();
            return {
              key: marker.dataset.markerAnchor ?? "",
              top: rect.top,
              right: rect.right,
              bottom: rect.bottom,
              left: rect.left,
            };
          });
        return {
          stage: {
            top: stageRect.top,
            right: stageRect.right,
            bottom: stageRect.bottom,
            left: stageRect.left,
          },
          markers,
        };
      });
      expect(markerBounds.markers).toHaveLength(7);
      for (const marker of markerBounds.markers) {
        expect(marker.top, marker.key).toBeGreaterThanOrEqual(
          markerBounds.stage.top - 1,
        );
        expect(marker.bottom, marker.key).toBeLessThanOrEqual(
          markerBounds.stage.bottom + 1,
        );
        expect(marker.left, marker.key).toBeGreaterThanOrEqual(-1);
        expect(marker.right, marker.key).toBeLessThanOrEqual(
          responsive.width + 1,
        );
      }
    });
  }

  test("anchors the preview as a bottom sheet on short landscape screens wider than 48rem", async ({
    page,
  }) => {
    const viewport = { width: 844, height: 390 };
    await openNavigator(page, viewport);
    await expectLiveScene(page);
    await focusFirstGroupAndMoon(page);

    const preview = page.locator("[data-repository-preview]");
    const layout = await preview.evaluate((node) => ({
      position: getComputedStyle(node).position,
      inlineTransform: (node as HTMLElement).style.transform,
    }));
    expect(layout.position).toBe("fixed");
    expect(layout.inlineTransform).toBe("");

    const box = await preview.boundingBox();
    expect(box).not.toBeNull();
    if (!box) return;
    expect(Math.abs(box.y + box.height - viewport.height)).toBeLessThanOrEqual(
      1,
    );
    await expectInsideViewport(page, preview);
    await expectNoHorizontalOverflow(page);
  });

  for (const viewport of viewports) {
    test(`reflows markers and preview at ${viewport.name}`, async ({
      page,
    }) => {
      await openNavigator(page, viewport);
      await expectLiveScene(page);
      await expectNoHorizontalOverflow(page);

      const { group, moon } = await focusFirstGroupAndMoon(page);
      const preview = page.locator("[data-repository-preview]");
      const close = page.getByRole("button", { name: "Close", exact: true });

      const groupMarkers = page.locator("[data-orbit-group]");
      await expect(groupMarkers).toHaveCount(7);
      for (const marker of await groupMarkers.all()) {
        const dimmed = await marker.evaluate(
          (node) =>
            node
              .closest("[data-marker-anchor]")
              ?.getAttribute("data-marker-dimmed") === "true",
        );
        if (dimmed) continue;
        await expect(marker).toBeVisible();
        await expectInsideViewport(page, marker);
        await expectTargetSize(marker);
      }
      await expectInsideViewport(page, group);
      await expectInsideViewport(page, moon);
      await expectTargetSize(moon);
      await expectInsideViewport(page, preview);
      await expectTargetSize(close);
      await expectTargetSize(preview.locator("[data-focus-key]").first());
      await expectHorizontalMarkers(page);
      await expectClearMarkerLanes(
        page,
        `${viewport.name} active group and focused preview`,
      );
      await expectNoHorizontalOverflow(page);
    });
  }

  for (const viewport of [viewports[0], viewports[3]]) {
    test(`keeps active, pinned, and Escape marker lanes clear at ${viewport.name}`, async ({
      page,
    }) => {
      await openNavigator(page, viewport);
      await expectLiveScene(page);
      await expectHorizontalMarkers(page);
      await expectClearMarkerLanes(page, `${viewport.name} idle`);

      const group = page.locator("[data-orbit-group]").first();
      await group.focus();
      await expect(group).toHaveAttribute("aria-expanded", "true");
      await expectClearMarkerLanes(page, `${viewport.name} active group`);

      const moon = page.locator("[data-orbit-moon]").first();
      await moon.focus();
      const preview = page.locator("[data-repository-preview]");
      await expect(preview).toBeVisible();
      await expectClearMarkerLanes(page, `${viewport.name} moon focus`);

      await page.keyboard.press("Enter");
      await expect(preview).toHaveAttribute("data-preview-pinned", "true");
      await expectClearMarkerLanes(page, `${viewport.name} pinned preview`);

      await page.keyboard.press("Escape");
      await expect(preview).toHaveCount(0);
      await expect(moon).toBeFocused();
      await expectClearMarkerLanes(page, `${viewport.name} preview dismissed`);

      await page.keyboard.press("Escape");
      await expect(group).toBeFocused();
      await expectClearMarkerLanes(page, `${viewport.name} moon collapsed`);

      await page.keyboard.press("Escape");
      await expect(page.locator("[data-orbit-ring]")).toBeFocused();
      await expectClearMarkerLanes(page, `${viewport.name} ring level`);
      await expectNoHorizontalOverflow(page);
    });
  }

  test("Save-Data creates no navigator canvas", async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(navigator, "connection", {
        configurable: true,
        value: {
          saveData: true,
          addEventListener: () => {},
          removeEventListener: () => {},
        },
      });
    });
    await openNavigator(page);
    await expect(page.locator("[data-capability-orbit]")).toHaveAttribute(
      "data-scene-mode",
      "static",
    );
    await expect(page.locator("[data-capability-orbit] canvas")).toHaveCount(0);
  });

  test("reduced motion creates no navigator canvas", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await openNavigator(page);
    await expect(page.locator("[data-capability-orbit]")).toHaveAttribute(
      "data-scene-mode",
      "static",
    );
    await expect(page.locator("[data-capability-orbit] canvas")).toHaveCount(0);
  });

  test("device memory at or below 2 GB creates no navigator canvas", async ({
    page,
  }) => {
    await page.addInitScript(() => {
      Object.defineProperty(navigator, "deviceMemory", {
        configurable: true,
        value: 2,
      });
    });
    await openNavigator(page);
    await expect(page.locator("[data-capability-orbit]")).toHaveAttribute(
      "data-scene-mode",
      "static",
    );
    await expect(page.locator("[data-capability-orbit] canvas")).toHaveCount(0);
  });
});
