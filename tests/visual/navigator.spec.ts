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
) {
  await page.setViewportSize(viewport);
  const response = await page.goto(navigatorPath, {
    waitUntil: "networkidle",
  });
  expect(response?.status()).toBeLessThan(400);
  await expect(page.locator("[data-capability-orbit]")).toBeVisible();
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

async function expectTargetSize(locator: Locator) {
  const box = await locator.boundingBox();
  expect(box).not.toBeNull();
  if (!box) return;
  expect(box.width).toBeGreaterThanOrEqual(44);
  expect(box.height).toBeGreaterThanOrEqual(44);
}

async function measureMarkerLanes(page: Page) {
  return page.locator("[data-orbit-ring]").evaluate((stage) => {
    const stageRect = stage.getBoundingClientRect();
    const markers = [
      ...document.querySelectorAll<HTMLElement>("[data-marker-anchor]"),
    ]
      .filter((node) => !node.hidden && node.getClientRects().length > 0)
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

  test("SSR exposes seven groups, 36 repositories, one fallback, and no canvas", async ({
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
    expect(navigator.match(/data-focus-key="repository:/g)).toHaveLength(36);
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

  test("renders nonblank WebGL pixels from the real navigator canvas", async ({
    page,
  }) => {
    await openNavigator(page);
    await expectLiveScene(page);
    const canvas = page.locator("[data-capability-orbit] canvas");

    await expect
      .poll(
        async () =>
          canvas.evaluate((node: HTMLCanvasElement) => {
            const gl =
              node.getContext("webgl2") ??
              (node.getContext("webgl") as WebGLRenderingContext | null);
            if (!gl) {
              return {
                supported: false,
                width: 0,
                height: 0,
                nonTransparent: 0,
                distinct: 0,
              };
            }
            const width = gl.drawingBufferWidth;
            const height = gl.drawingBufferHeight;
            const pixels = new Uint8Array(width * height * 4);
            gl.readPixels(
              0,
              0,
              width,
              height,
              gl.RGBA,
              gl.UNSIGNED_BYTE,
              pixels,
            );
            let nonTransparent = 0;
            const colors = new Set<number>();
            for (let index = 0; index < pixels.length; index += 4 * 97) {
              const red = pixels[index];
              const green = pixels[index + 1];
              const blue = pixels[index + 2];
              const alpha = pixels[index + 3];
              if (alpha > 0) nonTransparent += 1;
              colors.add((red << 16) | (green << 8) | blue | (alpha << 24));
            }
            return {
              supported: true,
              width,
              height,
              nonTransparent,
              distinct: colors.size,
            };
          }),
        { timeout: 20_000 },
      )
      .toMatchObject({
        supported: true,
        width: expect.any(Number),
        height: expect.any(Number),
        nonTransparent: expect.any(Number),
        distinct: expect.any(Number),
      });

    const sample = await canvas.evaluate((node: HTMLCanvasElement) => {
      const gl =
        node.getContext("webgl2") ??
        (node.getContext("webgl") as WebGLRenderingContext | null);
      if (!gl) return { width: 0, height: 0, nonTransparent: 0, distinct: 0 };
      const width = gl.drawingBufferWidth;
      const height = gl.drawingBufferHeight;
      const pixels = new Uint8Array(width * height * 4);
      gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
      let nonTransparent = 0;
      const colors = new Set<number>();
      for (let index = 0; index < pixels.length; index += 4 * 97) {
        if (pixels[index + 3] > 0) nonTransparent += 1;
        colors.add(
          (pixels[index] << 16) |
            (pixels[index + 1] << 8) |
            pixels[index + 2] |
            (pixels[index + 3] << 24),
        );
      }
      return { width, height, nonTransparent, distinct: colors.size };
    });
    expect(sample.width).toBeGreaterThan(0);
    expect(sample.height).toBeGreaterThan(0);
    expect(sample.nonTransparent).toBeGreaterThan(0);
    expect(sample.distinct).toBeGreaterThan(1);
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

    await page.locator("[data-orbit-group]").nth(3).hover({ force: true });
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
      await openNavigator(page, { width: 390, height: 844 });
      await expectLiveScene(page);

      const group = page.locator("[data-orbit-group]").first();
      await group.tap({ force: true });

      const moon = page.locator("[data-orbit-moon]").first();
      await expect(moon).toBeVisible();
      await moon.tap({ force: true });

      const preview = page.locator("[data-repository-preview]");
      await expect(preview).toBeVisible();
      await expect(preview).toHaveAttribute("data-preview-pinned", "true");

      await page.getByRole("button", { name: "Close", exact: true }).tap();
      await expect(preview).toHaveCount(0);
    });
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

      for (const marker of await page.locator("[data-orbit-group]").all()) {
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
