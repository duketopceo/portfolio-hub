import { expect, test, type Page } from "@playwright/test";
import { dropHttpsUpgradeFromDocuments, stubThirdParty } from "./stubs";
import { stubLivePulls } from "./stubs-pulls";
import { projectConfigs } from "../../src/data/projects";
import { isListedProject } from "../../src/lib/catalog-filter";

const routes = [
  { path: "/", name: "home" },
  { path: "/projects", name: "projects" },
  { path: "/projects/sphere", name: "projects-sphere" },
  { path: "/projects/khan", name: "project-dossier" },
  { path: "/projects/kate", name: "project-dossier-kate" },
  { path: "/projects/kurultai", name: "project-dossier-kurultai" },
  { path: "/projects/argus", name: "project-dossier-argus" },
  { path: "/projects/dayflow-linux", name: "project-dossier-dayflow" },
  { path: "/projects/openrouter", name: "project-dossier-openrouter" },
  { path: "/resume", name: "resume" },
  { path: "/about", name: "about" },
  { path: "/hire", name: "hire" },
  { path: "/missing-route", name: "not-found" },
] as const;

const viewports = [
  { name: "desktop", width: 1440, height: 1000 },
  { name: "mobile", width: 390, height: 844 },
] as const;

const publicAlias = "hello@luke-the-duke.com";
const machineReadableRoutes = [
  "/resume.json",
  "/resume.md",
  "/llms.txt",
  "/robots.txt",
  "/sitemap.xml",
  "/api/activity",
  "/api/repos",
  "/api/github/pulls",
  "/api/github/repo/Khan/summary",
  "/api/health",
] as const;
const forbiddenPersonalInfo = [
  {
    label: "Gmail mailbox",
    pattern: /[a-z0-9._%+-]+@gmail\.com/i,
  },
  {
    label: "employer mailbox",
    pattern: /luke\.k@bartlettroofs\.com/i,
  },
  {
    label: "telephone link",
    pattern: /\bhref\s*=\s*["']\s*tel\s*:/i,
  },
  {
    label: "phone number",
    pattern: /(?:\+?1[\s.-]?)?\(?\d{3}\)?[\s.-]\d{3}[\s.-]\d{4}\b/,
  },
  {
    label: "precise coordinates",
    pattern:
      /(?:\b-?\d{1,3}\.\d{3,}\s*,\s*-?\d{1,3}\.\d{3,}\b|\b-?\d{1,3}\.\d{3,}\s*°\s*[NSEW]\b)/i,
  },
] as const;

const masked = [
  "canvas",
  "iframe",
  "video",
  "[data-visual-mask]",
];

const capabilityGroups = [
  "evals-routing",
  "retrieval-memory",
  "agents-computer-use",
  "desktop-devtools",
  "platforms-web",
  "mobile-apps",
  "hardware-sim",
] as const;

const publicRegistry = projectConfigs.filter((p) => !p.private && isListedProject(p));
const privateListedCount = projectConfigs.filter((p) => p.private && isListedProject(p)).length;
const earlierPublic = projectConfigs.filter((p) => p.era === "earlier" && !p.private);

async function registrySlugs(page: Page): Promise<string[]> {
  return page.locator("#project-catalog [data-dense-project]").evaluateAll((rows) =>
    rows.map((row) => (row as HTMLElement).dataset.denseProject!).sort(),
  );
}

async function registryLinkSlugs(page: Page): Promise<string[]> {
  return page.locator('#project-catalog a[href^="/projects/"]').evaluateAll((links) =>
    Array.from(
      new Set(
        links
          .map((link) => link.getAttribute("href")!.split(/[?#]/)[0].split("/")[2])
          .filter((slug) => slug && slug !== "sphere"),
      ),
    ).sort(),
  );
}

function collectConsoleErrors(page: Page) {
  const errors: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  page.on("pageerror", (error) => errors.push(error.message));
  return errors;
}

async function expectNoHorizontalOverflow(page: Page) {
  const overflow = await page.evaluate(() => {
    const root = document.documentElement;
    return root.scrollWidth - root.clientWidth;
  });
  expect(overflow).toBeLessThanOrEqual(1);
}

test.describe("Portfolio visual acceptance matrix", () => {
  test.beforeEach(async ({ page }) => {
    await stubThirdParty(page);
    await dropHttpsUpgradeFromDocuments(page);
  });

  for (const route of routes) {
    for (const viewport of viewports) {
      test(`${route.name} ${viewport.name}`, async ({ page }) => {
        const consoleErrors = collectConsoleErrors(page);
        await page.setViewportSize({
          width: viewport.width,
          height: viewport.height,
        });
        if (route.name === "about") await stubLivePulls(page);
        const response = await page.goto(route.path, { waitUntil: "networkidle" });
        if (route.name === "not-found") {
          expect(response?.status()).toBe(404);
        } else {
          expect(response?.status()).toBeLessThan(400);
        }

        await expectNoHorizontalOverflow(page);
        await expect(page.locator("main")).toBeVisible();
        // The fixed full-viewport cosmic background (starfield canvas
        // and still) is animated and would paint
        // over the hero; .cosmic-bg contains every such layer, so hide it for
        // baselines only. Its static renditions have their own deterministic
        // captures below (reduced motion / WebGL disabled).
        await page.addStyleTag({ content: ".cosmic-bg { display: none !important; }" });
        await expect(page).toHaveScreenshot(
          `${route.name}-${viewport.name}.png`,
          { fullPage: true, mask: masked.map((selector) => page.locator(selector)) },
        );
        const unexpectedErrors = consoleErrors.filter(
          (error) =>
            !(
              route.name === "not-found" &&
              error.includes("Failed to load resource") &&
              error.includes("404")
            ),
        );
        expect(unexpectedErrors).toEqual([]);
      });
    }
  }

  test("public routes do not expose private personal contact details", async ({
    page,
  }) => {
    const violations: string[] = [];

    for (const route of routes) {
      await page.goto(route.path, { waitUntil: "networkidle" });
      const html = await page.locator("html").evaluate((el) => el.outerHTML);
      for (const { label, pattern } of forbiddenPersonalInfo) {
        if (pattern.test(html)) violations.push(`${route.path}: ${label}`);
      }
    }

    const machineBodies: string[] = [];
    for (const path of machineReadableRoutes) {
      const response = await page.request.get(path);
      expect(response.status()).toBe(200);
      const body = await response.text();
      machineBodies.push(body);
      for (const { label, pattern } of forbiddenPersonalInfo) {
        if (pattern.test(body)) violations.push(`${path}: ${label}`);
      }
    }

    expect(violations).toEqual([]);

    await page.goto("/hire", { waitUntil: "networkidle" });
    const html = await page.locator("html").evaluate((el) => el.outerHTML);
    const emails = new Set(
      [html, ...machineBodies].flatMap((body) =>
        Array.from(
          body.matchAll(/[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/gi),
          (match) => match[0],
        ),
      ),
    );
    expect(Array.from(emails)).toEqual([publicAlias]);
  });

  // Four flagship cards, two by two: cards in one row share one height; on a phone
  // they stack and each takes the height its proof needs.
  for (const viewport of viewports) {
    for (const path of ["/", "/projects"]) {
      test(`lead cards share one height: ${path} ${viewport.name}`, async ({ page }) => {
        await page.setViewportSize({ width: viewport.width, height: viewport.height });
        await page.goto(path, { waitUntil: "networkidle" });
        const boxes = await page
          .locator('.lead-card[data-variant="flagship"]')
          .evaluateAll((cards) =>
            cards.map((c) => {
              const r = c.getBoundingClientRect();
              return { top: Math.round(r.top + window.scrollY), height: Math.round(r.height) };
            }),
          );
        expect(boxes).toHaveLength(4);
        if (viewport.width >= 900) {
          const rows = new Map<number, number[]>();
          for (const b of boxes) rows.set(b.top, [...(rows.get(b.top) ?? []), b.height]);
          expect(rows.size).toBe(2);
          for (const heights of rows.values()) expect(new Set(heights).size).toBe(1);
        }
      });
    }
  }

  test("registry exposes the real public/private counts and every direct group link", async ({
    page,
  }) => {
    expect(publicRegistry).toHaveLength(27);
    expect(privateListedCount).toBe(9);

    await page.goto("/projects", { waitUntil: "networkidle" });
    await expect(page.locator(".catalog-private")).toHaveText(
      `Plus ${privateListedCount} private and client projects, details on request.`,
    );
    await expect(page.locator("#project-catalog")).toBeVisible();

    for (const group of capabilityGroups) {
      await page.goto(`/projects?group=${group}`, { waitUntil: "networkidle" });
      await expect(page.locator(`#catalog-filter-${group}`)).toHaveAttribute(
        "aria-pressed",
        "true",
      );
      const expected = publicRegistry
        .filter((p) => p.capability === group)
        .map((p) => p.slug)
        .sort();
      expect(await registrySlugs(page), group).toEqual(expected);
      expect(expected.length, group).toBeGreaterThan(0);
    }
  });

  test("registry restores query, group and status and canonicalizes invalid values", async ({
    page,
  }) => {
    await page.goto("/projects?group=platforms-web&status=live&q=issue", {
      waitUntil: "networkidle",
    });
    await expect(page.locator("#catalog-filter-platforms-web")).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await expect(page.locator("#catalog-status-live")).toHaveAttribute("aria-pressed", "true");
    await expect(page.locator('input[type="search"]')).toHaveValue("issue");
    const restored = await registrySlugs(page);
    expect(restored.length).toBeGreaterThan(0);

    await page.locator("#catalog-filter-all").click();
    await page.locator("#catalog-status-all").click();
    await page.locator('input[type="search"]').fill("");
    await page.locator("#catalog-filter-platforms-web").click();
    await page.locator("#catalog-status-live").click();
    await page.locator('input[type="search"]').fill("issue");
    expect(await registrySlugs(page)).toEqual(restored);
    await expect(page).toHaveURL(/group=platforms-web&status=live&q=issue/);

    await page.goto("/projects?group=not-a-capability&status=not-a-status", {
      waitUntil: "networkidle",
    });
    await expect(page).not.toHaveURL(/group=|status=/);
    await expect(page.locator("#catalog-filter-all")).toHaveAttribute("aria-pressed", "true");
    await expect(page.locator("#catalog-status-all")).toHaveAttribute("aria-pressed", "true");
  });

  test("registry back and forward restore group and status state", async ({ page }) => {
    await page.goto("/projects", { waitUntil: "networkidle" });
    await page.locator("#catalog-filter-evals-routing").click();
    await page.locator("#catalog-status-live").click();
    await expect(page).toHaveURL(/group=evals-routing&status=live/);
    await page.locator("#catalog-filter-retrieval-memory").click();
    await expect(page).toHaveURL(/group=retrieval-memory&status=live/);

    await page.goBack({ waitUntil: "networkidle" });
    await expect(page).toHaveURL(/group=evals-routing&status=live/);
    await expect(page.locator("#catalog-filter-evals-routing")).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await expect(page.locator("#catalog-status-live")).toHaveAttribute("aria-pressed", "true");

    await page.goBack({ waitUntil: "networkidle" });
    await expect(page).toHaveURL(/group=evals-routing$/);
    await expect(page.locator("#catalog-filter-evals-routing")).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await expect(page.locator("#catalog-status-all")).toHaveAttribute("aria-pressed", "true");

    await page.goBack({ waitUntil: "networkidle" });
    await expect(page).toHaveURL(/\/projects$/);
    await expect(page.locator("#catalog-filter-all")).toHaveAttribute("aria-pressed", "true");
    await expect(page.locator("#catalog-status-all")).toHaveAttribute("aria-pressed", "true");

    await page.goForward({ waitUntil: "networkidle" });
    await expect(page).toHaveURL(/group=evals-routing$/);
    await expect(page.locator("#catalog-filter-evals-routing")).toHaveAttribute(
      "aria-pressed",
      "true",
    );
  });

  test("registry empty results expose a working clear-filters action", async ({ page }) => {
    await page.goto("/projects", { waitUntil: "networkidle" });
    await page.locator('input[type="search"]').fill("no-such-project-zzzz-u14");
    await expect(page.locator(".catalog-empty")).toContainText("No projects match");
    await page.getByRole("button", { name: "Clear filters" }).click();
    await expect(page).toHaveURL(/\/projects$/);
    await expect(page.locator('input[type="search"]')).toHaveValue("");
    await expect(page.locator("#catalog-filter-all")).toHaveAttribute("aria-pressed", "true");
    await expect(page.locator(".catalog-empty")).toHaveCount(0);
    expect(await registryLinkSlugs(page)).toEqual(
      publicRegistry.map((p) => p.slug).sort(),
    );
  });

  test("registry map and list are keyboard operable with frozen event names and payloads", async ({
    page,
  }) => {
    await page.goto("/projects", { waitUntil: "networkidle" });
    const mapButton = page.locator("#catalog-view-map");
    await mapButton.focus();
    await page.keyboard.press("Enter");
    await expect(mapButton).toHaveAttribute("aria-pressed", "true");
    await expect(page.locator("#project-catalog figure svg:visible")).toHaveCount(1);

    const lead = page
      .locator('#project-catalog [data-umami-event="gravity-lead-open"]:visible')
      .first();
    await expect(lead).toHaveAttribute("data-umami-event-slug", /.+/);

    await page.evaluate(() => {
      const target = window as typeof window & {
        __registryEvents?: { name: string; detail: unknown }[];
      };
      target.__registryEvents = [];
      for (const name of ["projects:group", "projects:group-active"]) {
        window.addEventListener(name, (event) => {
          target.__registryEvents!.push({
            name,
            detail: (event as CustomEvent<unknown>).detail,
          });
        });
      }
    });

    const groupButton = page
      .locator(
        '#project-catalog svg:visible [role="button"][data-umami-event="gravity-group"]',
      )
      .first();
    const group = await groupButton.getAttribute("data-umami-event-group");
    expect(group).toBeTruthy();
    await groupButton.focus();
    await page.keyboard.press("Enter");

    await expect(page).toHaveURL(new RegExp(`group=${group}`));
    await expect(page.locator("#catalog-view-list")).toHaveAttribute("aria-pressed", "true");
    await expect(page.locator(`#catalog-filter-${group}`)).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await expect
      .poll(async () =>
        page.evaluate(
          () =>
            (window as typeof window & {
              __registryEvents?: { name: string; detail: unknown }[];
            }).__registryEvents ?? [],
        ),
      )
      .toEqual(
        expect.arrayContaining([
          { name: "projects:group", detail: group },
          { name: "projects:group-active", detail: group },
        ]),
      );
  });

  test("registry map and list work by touch at 375px and reach every public project", async ({
    browser,
    baseURL,
  }) => {
    const context = await browser.newContext({
      baseURL,
      viewport: { width: 375, height: 812 },
      isMobile: true,
      hasTouch: true,
    });
    const page = await context.newPage();
    try {
      await stubThirdParty(page);
      await dropHttpsUpgradeFromDocuments(page);
      await page.goto("/projects", { waitUntil: "networkidle" });
      await expectNoHorizontalOverflow(page);

      await page.locator("details.catalog-small summary").tap();
      const expected = publicRegistry.map((p) => p.slug).sort();
      expect(await registryLinkSlugs(page)).toEqual(expected);
      for (const slug of expected) {
        await expect(
          page.locator(`#project-catalog a[href="/projects/${slug}"]:visible`).first(),
        ).toBeVisible();
      }

      await page.locator("#catalog-view-map").tap();
      await expect(page.locator("#project-catalog figure svg:visible")).toHaveCount(1);
      await expectNoHorizontalOverflow(page);
      await page.locator("#project-catalog figure details summary").tap();
      expect(await registryLinkSlugs(page)).toEqual(expected);
      for (const slug of expected) {
        await expect(
          page.locator(`#project-catalog a[href="/projects/${slug}"]:visible`).first(),
        ).toBeVisible();
      }

      const groupButton = page
        .locator(
          '#project-catalog svg:visible [role="button"][data-umami-event="gravity-group"]',
        )
        .first();
      const group = await groupButton.getAttribute("data-umami-event-group");
      await groupButton.tap();
      await expect(page).toHaveURL(new RegExp(`group=${group}`));
      await expect(page.locator("#catalog-view-list")).toHaveAttribute(
        "aria-pressed",
        "true",
      );
      await expectNoHorizontalOverflow(page);
    } finally {
      await context.close();
    }
  });

  test("earlier work renders all seven public repoCreatedAt years without an em dash", async ({
    page,
  }) => {
    expect(earlierPublic).toHaveLength(7);
    expect(earlierPublic.every((p) => Boolean(p.repoCreatedAt))).toBe(true);
    expect(earlierPublic.find((p) => p.slug === "crucible")?.repoCreatedAt).toBe(
      "2026-08-30",
    );

    await page.goto("/projects#earlier-work", { waitUntil: "networkidle" });
    const rows = await page.locator("#earlier-work tbody tr").evaluateAll((elements) =>
      elements.map((row) => ({
        name: row.querySelector("th")?.textContent?.trim(),
        year: row.children[2]?.textContent?.trim(),
      })),
    );
    expect(rows).toHaveLength(7);
    expect(rows.map((row) => row.name)).toEqual(earlierPublic.map((p) => p.displayName));
    for (const [index, project] of earlierPublic.entries()) {
      const year = new Date(`${project.repoCreatedAt}T00:00:00Z`).getUTCFullYear().toString();
      expect(rows[index].year, project.displayName).toBe(year);
      expect(rows[index].year).not.toBe("—");
    }
    expect(rows.find((row) => row.name === "Crucible")?.year).toBe("2026");
  });

  test("earlier work stacks complete names, years and source actions on phones", async ({
    page,
  }) => {
    for (const width of [375, 390]) {
      await page.setViewportSize({ width, height: 844 });
      await page.goto("/projects#earlier-work", { waitUntil: "networkidle" });

      const mobile = page.locator("#earlier-work [data-earlier-work-mobile]");
      await expect(mobile).toBeVisible();
      await expect(page.locator("#earlier-work .dossier-services")).toBeHidden();
      const cards = mobile.locator("[data-earlier-work-card]");
      await expect(cards).toHaveCount(earlierPublic.length);

      const geometry = await cards.evaluateAll((elements) =>
        elements.map((card, index) => {
          const measure = (element: Element) => {
            const rect = element.getBoundingClientRect();
            return {
              left: rect.left,
              right: rect.right,
              width: rect.width,
              height: rect.height,
              text: element.textContent?.trim() ?? "",
            };
          };
          const box = (selector: string) => {
            const element = card.querySelector(selector);
            if (!element) throw new Error(`Missing ${selector} in mobile row ${index}`);
            return measure(element);
          };
          return {
            card: measure(card),
            name: box("[data-earlier-work-name]"),
            year: box("[data-earlier-work-year]"),
            sourceLabel: box("[data-earlier-work-source-label]"),
            sourceLink: box("[data-earlier-work-source-link]"),
          };
        }),
      );

      expect(geometry.map((row) => row.name.text)).toEqual(
        earlierPublic.map((project) => project.displayName),
      );
      for (const [index, row] of geometry.entries()) {
        expect(row.year.text).toBe(
          new Date(`${earlierPublic[index].repoCreatedAt}T00:00:00Z`)
            .getUTCFullYear()
            .toString(),
        );
        expect(row.sourceLabel.text).toBe("Source");
        expect(row.sourceLink.text).toBe("GitHub ↗");
        for (const box of [
          row.card,
          row.name,
          row.year,
          row.sourceLabel,
          row.sourceLink,
        ]) {
          expect(box.width, `width ${width}: ${row.name.text}`).toBeGreaterThan(0);
          expect(box.left, `left ${width}: ${row.name.text}`).toBeGreaterThanOrEqual(0);
          expect(box.right, `right ${width}: ${row.name.text}`).toBeLessThanOrEqual(width);
        }
        expect(row.sourceLink.height).toBeGreaterThanOrEqual(44);
      }

      const overflow = await mobile.evaluate((element) => ({
        clientWidth: element.clientWidth,
        scrollWidth: element.scrollWidth,
      }));
      expect(overflow.scrollWidth).toBeLessThanOrEqual(overflow.clientWidth);
      await expectNoHorizontalOverflow(page);
    }
  });

  test("registry is materially shorter than the previous baselines", async ({ page }) => {
    // Pre-U14 full-page baselines: 5613px desktop and 10499px mobile.
    await page.setViewportSize({ width: 1440, height: 1000 });
    await page.goto("/projects", { waitUntil: "networkidle" });
    const desktopHeight = await page.evaluate(() => document.documentElement.scrollHeight);
    expect(desktopHeight).toBeLessThan(4600);

    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto("/projects", { waitUntil: "networkidle" });
    const mobileHeight = await page.evaluate(() => document.documentElement.scrollHeight);
    expect(mobileHeight).toBeLessThan(8400);
    await expectNoHorizontalOverflow(page);
  });

  test("registry client HTML contains no private project identity", async ({ page }) => {
    await page.goto("/projects", { waitUntil: "networkidle" });
    const html = await page.locator("html").evaluate((element) => element.outerHTML);
    const publicCopy = JSON.stringify(publicRegistry);
    for (const project of projectConfigs.filter((p) => p.private && isListedProject(p))) {
      expect(html).not.toContain(`/projects/${project.slug}`);
      // A private display name is only a leak when public copy does not
      // independently use the same ordinary word (for example, "Kate").
      if (!publicCopy.includes(project.displayName)) {
        expect(html).not.toContain(project.displayName);
      }
    }
    const earlierNames = await page
      .locator("#earlier-work tbody th")
      .evaluateAll((cells) => cells.map((cell) => cell.textContent?.trim()));
    for (const project of projectConfigs.filter((p) => p.private && p.era === "earlier")) {
      expect(earlierNames).not.toContain(project.displayName);
    }
  });

  // Phones and tablets (touch contexts, so the coarse-pointer rules apply). Home and
  // one dossier get baselines; every viewport must have no horizontal scroll, tap
  // targets of 44 px or more, a gravity map that picks a group by tap, and exactly
  // one visible rendering of the map (chosen by CSS, so no flash of the wrong one).
  const touchViewports = [
    { name: "iphone-375", width: 375, height: 812 },
    { name: "iphone-430", width: 430, height: 932 },
    { name: "ipad-mini-744", width: 744, height: 1133 },
    { name: "ipad-820", width: 820, height: 1180 },
    { name: "ipad-pro-portrait-1024", width: 1024, height: 1366 },
    { name: "ipad-pro-landscape-1366", width: 1366, height: 1024 },
    { name: "ipad-landscape-1180", width: 1180, height: 820 },
  ] as const;

  for (const viewport of touchViewports) {
    test(`touch layout ${viewport.name}`, async ({ browser, baseURL }) => {
      const context = await browser.newContext({
        baseURL,
        viewport: { width: viewport.width, height: viewport.height },
        deviceScaleFactor: 1,
        isMobile: true,
        hasTouch: true,
        colorScheme: "dark",
      });
      const page = await context.newPage();
      try {
        await stubThirdParty(page);
        await dropHttpsUpgradeFromDocuments(page);
        for (const [path, name] of [
          ["/", "home"],
          ["/projects/orchestral", "dossier-orchestral"],
        ] as const) {
          await page.goto(path, { waitUntil: "networkidle" });
          await expectNoHorizontalOverflow(page);
          const tooSmall = await page.evaluate(() => {
            const out: string[] = [];
            const sel = 'a[href], button, summary, [role="button"]';
            for (const el of document.querySelectorAll<HTMLElement>(sel)) {
              const cs = getComputedStyle(el);
              if (cs.display === "none" || cs.visibility === "hidden" || cs.pointerEvents === "none") continue;
              if (el.closest(".sr-only") || el.getAttribute("tabindex") === "-1" || el.closest("svg")) continue;
              if (el.closest('[aria-hidden="true"]')) continue;
              if (cs.display === "inline" && el.closest("p, li, dd, td, figcaption")) continue;
              const b = el.getBoundingClientRect();
              if (b.width === 0 || b.height === 0) continue;
              if (b.height < 43.5 || b.width < 43.5) out.push(`${el.tagName}.${el.className} ${Math.round(b.width)}x${Math.round(b.height)}`);
            }
            return out;
          });
          expect(tooSmall, `${path} small tap targets`).toEqual([]);
          if (name === "home") {
            // One map visible; the group centres are at least 44 CSS px to tap.
            const visible = await page.locator("figure svg:visible").count();
            expect(visible).toBe(1);
            const hit = await page
              .locator('figure svg:visible [role="button"] circle')
              .first()
              .evaluate((c) => {
                const r = c.getBoundingClientRect();
                return Math.min(r.width, r.height);
              });
            expect(hit).toBeGreaterThanOrEqual(43.5);
          }
          await page.addStyleTag({ content: ".cosmic-bg { display: none !important; }" });
          await expect(page).toHaveScreenshot(`touch-${name}-${viewport.name}.png`, {
            fullPage: true,
            mask: masked.map((selector) => page.locator(selector)),
          });
        }
      } finally {
        await context.close();
      }
    });
  }

  test("tapping a group on the touch map opens the archive filtered to it", async ({ browser, baseURL }) => {
    const context = await browser.newContext({
      baseURL,
      viewport: { width: 390, height: 844 },
      isMobile: true,
      hasTouch: true,
    });
    const page = await context.newPage();
    try {
      await stubThirdParty(page);
      await dropHttpsUpgradeFromDocuments(page);
      await page.goto("/", { waitUntil: "networkidle" });
      await page.locator('figure svg:visible [role="button"]').first().tap();
      await expect(page).toHaveURL(/\/projects\?group=/);
      await expect(page.locator("#project-catalog")).toBeVisible();
    } finally {
      await context.close();
    }
  });

  test("no intro overlay or card torch on first visit", async ({
    browser,
    baseURL,
  }) => {
    const context = await browser.newContext({ baseURL });
    const freshPage = await context.newPage();
    try {
      await freshPage.goto("/about", { waitUntil: "networkidle" });
      await expect(freshPage.locator(".welcome-intro")).toHaveCount(0);
      await expect(freshPage.getByRole("button", { name: "Got it" })).toHaveCount(0);
    } finally {
      await context.close();
    }
  });

  // The test browser renders WebGL in software (SwiftShader), so the cosmic
  // background correctly stays on its static plate; ?cosmos=live is the QA
  // override that forces the live scene.
  test("default test browser (software GL) keeps the static background plate", async ({
    page,
  }) => {
    await page.goto("/", { waitUntil: "networkidle" });
    await expect(page.locator(".cosmic-bg")).toHaveAttribute("data-cosmos", "static");
    await expect(page.locator(".cosmic-bg .cosmos-stars-still")).toHaveCount(1);
    await expect(page.locator(".cosmic-bg canvas")).toHaveCount(0);
  });

  test("?cosmos=live mounts the canvas and flips data-cosmos to live", async ({ page }) => {
    test.setTimeout(120_000);
    await page.goto("/?cosmos=live&cosmos-tier=pin", { waitUntil: "networkidle" });
    await expect(page.locator(".cosmic-bg")).toHaveAttribute("data-cosmos", "live", { timeout: 30_000 });
    await expect(page.locator(".cosmic-bg canvas")).toHaveCount(1, { timeout: 30_000 });
  });

  test("live background draws the starfield in its one WebGL canvas", async ({
    page,
  }) => {
    test.setTimeout(120_000);
    await page.goto("/?cosmos=live&cosmos-tier=pin", { waitUntil: "networkidle" });
    await expect(page.locator(".cosmic-bg canvas[data-engine]")).toHaveCount(1, { timeout: 30_000 });
    await expect(page.locator(".cosmic-bg")).toHaveAttribute("data-scene", "live", { timeout: 60_000 });
    // The canvas does not preserve its drawing buffer, so reading it directly
    // is timing-dependent. Put it over magenta instead: stars add white light,
    // so they show as pixels with a green channel (magenta has none).
    await page.addStyleTag({
      content:
        ".cosmic-bg{background:#f0f !important} .cosmic-bg__scrim,.cosmic-bg__vignette,.cosmic-bg__noise,.cosmos-plate{display:none !important}",
    });
    await expect
      .poll(
        async () => {
          const png = await page.locator(".cosmic-bg").screenshot();
          return page.evaluate(async (b64) => {
            const img = new Image();
            img.src = `data:image/png;base64,${b64}`;
            await img.decode();
            const c = document.createElement("canvas");
            c.width = img.width;
            c.height = img.height;
            const g = c.getContext("2d");
            if (!g) return 0;
            g.drawImage(img, 0, 0);
            const d = g.getImageData(0, 0, c.width, c.height).data;
            let lit = 0;
            for (let i = 0; i < d.length; i += 4) if (d[i + 1] > 60) lit += 1;
            return lit;
          }, png.toString("base64"));
        },
        { timeout: 30_000 },
      )
      .toBeGreaterThan(500);
  });

  test("live background is exactly one WebGL canvas and one starfield plate on home", async ({
    page,
  }) => {
    test.setTimeout(120_000);
    await page.goto("/?cosmos=live&cosmos-tier=pin", { waitUntil: "networkidle" });
    await expect(page.locator(".cosmic-bg canvas[data-engine]")).toHaveCount(1, { timeout: 30_000 });
    // The background is stars only: no second canvas, no central object, no planets, no grid.
    await expect(page.locator(".cosmic-bg canvas")).toHaveCount(1);
    await expect(page.locator(".cosmos-stars-still")).toHaveCount(1);
    await expect(page.locator(".cosmos-body, .cosmos-svg, .cosmos-dust, .cosmic-bg__grid")).toHaveCount(0);
  });

  // Plan R17: reading pages keep the static plate even when live motion is asked for.
  test("pages other than home keep the static plate with ?cosmos=live", async ({ page }) => {
    for (const path of ["/about", "/projects"]) {
      await page.goto(`${path}?cosmos=live&cosmos-tier=pin`, { waitUntil: "networkidle" });
      await expect(page.locator(".cosmic-bg")).toHaveAttribute("data-cosmos", "static");
      await expect(page.locator(".cosmic-bg canvas")).toHaveCount(0);
      await expect(page.locator(".cosmos-stars-still")).toHaveCount(1);
    }
  });

  // Software GL here runs the live scene at about 10 fps, well under budget:
  // the monitor must step quality down, then hand the stage to the plate.
  test("live scene steps quality down and then switches to the static plate when frames stay slow", async ({
    page,
  }) => {
    test.setTimeout(120_000);
    const tierLogs: string[] = [];
    page.on("console", (m) => {
      if (m.text().startsWith("[cosmos]")) tierLogs.push(m.text());
    });
    await page.goto("/?cosmos=live", { waitUntil: "networkidle" });
    const bg = page.locator(".cosmic-bg");
    // Each rung down thins the starfield; the last hands over to the still.
    await expect(bg).toHaveAttribute("data-cosmos-tier", "high", { timeout: 60_000 });
    await expect(bg).toHaveAttribute("data-cosmos-tier", "low", { timeout: 60_000 });
    await expect(bg).toHaveAttribute("data-cosmos-tier", "plate", { timeout: 60_000 });
    await expect(bg).toHaveAttribute("data-scene", "plate");
    await expect(bg).toHaveAttribute("data-cosmos", "static");
    await expect(page.locator(".cosmic-bg canvas[data-engine]")).toHaveCount(0);
    expect(tierLogs.some((l) => l.includes("full -> high"))).toBe(true);
    expect(tierLogs.some((l) => l.includes("high -> low"))).toBe(true);
    expect(tierLogs.some((l) => l.includes("low -> plate"))).toBe(true);
  });

  test("live scene hands back to the static plate when WebGL context is lost", async ({
    page,
  }) => {
    test.setTimeout(120_000);
    await page.goto("/?cosmos=live&cosmos-tier=pin", { waitUntil: "networkidle" });
    await expect(page.locator(".cosmic-bg")).toHaveAttribute("data-scene", "live", {
      timeout: 60_000,
    });
    await page.evaluate(() => {
      const c = document.querySelector<HTMLCanvasElement>(".cosmic-bg canvas[data-engine]");
      const gl = (c?.getContext("webgl2") ?? c?.getContext("webgl")) as WebGLRenderingContext | null;
      gl?.getExtension("WEBGL_lose_context")?.loseContext();
    });
    await expect(page.locator(".cosmic-bg")).toHaveAttribute("data-scene", "plate", {
      timeout: 15_000,
    });
  });

  // Deterministic captures of the static renditions (SVG + CSS): reduced
  // motion, and WebGL unavailable. No pixel tolerance games: nothing here
  // animates (animations are disabled for CSS, and no canvas mounts).
  const staticCaptures = [
    { name: "home-desktop", path: "/", width: 1440, height: 900, scroll: 0 },
    { name: "home-mobile", path: "/", width: 390, height: 844, scroll: 0 },
    { name: "home-desktop-scrolled", path: "/", width: 1440, height: 900, scroll: 900 },
    { name: "about-desktop", path: "/about", width: 1440, height: 900, scroll: 0 },
  ] as const;

  for (const capture of staticCaptures) {
    test(`static cosmic background, reduced motion: ${capture.name}`, async ({ page }) => {
      await page.emulateMedia({ reducedMotion: "reduce" });
      await page.setViewportSize({ width: capture.width, height: capture.height });
      await page.goto(capture.path, { waitUntil: "networkidle" });
      await expect(page.locator("canvas")).toHaveCount(0);
      await page.evaluate((y) => window.scrollTo(0, y), capture.scroll);
      await page.addStyleTag({
        content: "main, header, footer { visibility: hidden !important; }",
      });
      await expect(page.locator(".cosmic-bg")).toHaveScreenshot(
        `cosmos-reduced-${capture.name}.png`,
      );
    });
  }

  for (const capture of staticCaptures.filter((c) => c.scroll === 0 && c.name !== "about-desktop")) {
    test(`static cosmic background, WebGL unavailable: ${capture.name}`, async ({ page }) => {
      await page.addInitScript(() => {
        const original = HTMLCanvasElement.prototype.getContext;
        HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, type: string, ...rest: unknown[]) {
          if (/webgl/i.test(type)) return null;
          return (original as (...a: unknown[]) => unknown).call(this, type, ...rest);
        } as typeof original;
      });
      await page.setViewportSize({ width: capture.width, height: capture.height });
      await page.goto(capture.path, { waitUntil: "networkidle" });
      await expect(page.locator(".cosmic-bg")).toHaveAttribute("data-cosmos", "static");
      await page.addStyleTag({
        content: "main, header, footer { visibility: hidden !important; }",
      });
      await expect(page.locator(".cosmic-bg")).toHaveScreenshot(
        `cosmos-nowebgl-${capture.name}.png`,
      );
    });
  }

  test("the static starfield is a still: no central object, no animation", async ({ page }) => {
    await page.addInitScript(() => {
      const original = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, type: string, ...rest: unknown[]) {
        if (/webgl/i.test(type)) return null;
        return (original as (...a: unknown[]) => unknown).call(this, type, ...rest);
      } as typeof original;
    });
    await page.goto("/", { waitUntil: "networkidle" });
    await expect(page.locator(".cosmic-bg")).toHaveAttribute("data-cosmos", "static");
    await expect(page.locator(".cosmic-bg .cosmos-stars-still")).toHaveCount(1);
    await expect(page.locator(".cosmic-bg svg")).toHaveCount(0);
  });

  test("reduced motion creates no WebGL canvases", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/", { waitUntil: "networkidle" });
    await expect(page.locator("canvas")).toHaveCount(0);
  });

  // The cosmic background only mounts a canvas when live (not in this
  // software-GL browser); the /hire backdrop (R18) is the only canvas here.
  test("hire backdrop renders one canvas with motion", async ({ page }) => {
    await page.goto("/hire", { waitUntil: "networkidle" });
    await expect(page.locator(".hire-backdrop canvas")).toHaveCount(1);
    await expect(page.locator("canvas")).toHaveCount(1);
  });

  test("hire backdrop creates no canvas under reduced motion", async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/hire", { waitUntil: "networkidle" });
    await expect(page.locator("canvas")).toHaveCount(0);
  });

  test("hire backdrop creates no canvas with Save-Data", async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(navigator, "connection", {
        value: { saveData: true },
      });
    });
    await page.goto("/hire", { waitUntil: "networkidle" });
    await expect(page.locator(".hire-backdrop")).toHaveCount(0);
    await expect(page.locator("canvas")).toHaveCount(0);
  });

  test("home is the landing: words, gravity map, the flagships, the signal and a closing row", async ({
    page,
  }) => {
    await page.goto("/", { waitUntil: "networkidle" });
    await expect(page.locator("h1")).toHaveCount(1);
    await expect(page.locator("h1")).toHaveText(/Luke\s*Kimball/i);
    await expect(page.locator(".solar-system")).toHaveCount(0);
    await expect(page.locator('.landing__map svg[aria-label^="Lead projects"]:visible')).toHaveCount(1);
    await expect(page.locator(".landing__map svg:visible [role=button][data-umami-event=gravity-group]")).toHaveCount(7);
    await expect(page.locator('.lead-card[data-variant="flagship"]')).toHaveCount(4);
    await expect(page.locator(".home-transmissions")).toHaveCount(1);
    await expect(page.locator(".category-group")).toHaveCount(0);
    await expect(page.locator(".home-close")).toHaveCount(1);
    const order = await page.evaluate(() => {
      const top = (sel: string) => document.querySelector(sel)!.getBoundingClientRect().top;
      return [top(".landing__map"), top(".lead-card"), top(".home-transmissions"), top(".home-close")];
    });
    expect([...order].sort((a, b) => a - b)).toEqual(order);
    await expect(page.locator(".landing__actions").getByRole("link", { name: /R[ée]sum[ée]/ })).toHaveAttribute(
      "href",
      "/resume",
    );
  });

  test("home first screen holds name, contact and proof, and the map takes at most half the width at 1440x900", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/", { waitUntil: "networkidle" });
    for (const locator of [
      page.locator("h1"),
      page.locator(".landing__actions").getByRole("link", { name: /R[ée]sum[ée]/ }),
      page.locator(".landing__actions").getByRole("link", { name: "Email" }),
      page.locator(".landing__actions").getByRole("link", { name: /GitHub/ }),
      page.locator(".landing__proof"),
      page.locator(".landing__map svg:visible"),
    ]) {
      const box = await locator.boundingBox();
      expect(box).not.toBeNull();
      expect(box!.y).toBeGreaterThanOrEqual(0);
      expect(box!.y + box!.height).toBeLessThanOrEqual(900);
    }
    const words = await page.locator(".landing__words").boundingBox();
    const map = await page.locator(".landing__map").boundingBox();
    expect(map!.width / 1440).toBeLessThanOrEqual(0.5);
    expect(map!.x).toBeGreaterThanOrEqual(words!.x + words!.width - 1);
  });

  // Interim pre-U13 ceiling; the rebuilt homepage tightens this again in U5.
  for (const [width, height, max] of [
    [1440, 900, 4600],
    [390, 844, 8000],
  ] as const) {
    test(`home is at most ${max}px tall at ${width}x${height}`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      await page.goto("/", { waitUntil: "networkidle" });
      const tall = await page.evaluate(() => document.documentElement.scrollHeight);
      expect(tall).toBeLessThanOrEqual(max);
    });
  }

  test("home has no horizontal overflow at phone width, words first, then the map", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/", { waitUntil: "networkidle" });
    await expectNoHorizontalOverflow(page);
    const [words, map] = await page.evaluate(() => [
      document.querySelector(".landing__words")!.getBoundingClientRect().top,
      document.querySelector(".landing__map")!.getBoundingClientRect().top,
    ]);
    expect(words).toBeLessThan(map);
  });

  // The landing: stacked (words above the map) in portrait, side by side in landscape from 1024px.
  for (const [width, height, sideBySide] of [
    [744, 1133, false],
    [820, 1180, false],
    [1024, 1366, false],
    [1180, 820, true],
    [1366, 1024, true],
  ] as const) {
    test(`landing is ${sideBySide ? "side by side" : "stacked"} at ${width}x${height}`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      await page.goto("/", { waitUntil: "networkidle" });
      const words = (await page.locator(".landing__words").boundingBox())!;
      const map = (await page.locator(".landing__map").boundingBox())!;
      if (sideBySide) {
        expect(map.x).toBeGreaterThanOrEqual(words.x + words.width - 1);
        const svg = (await page.locator(".landing__map svg:visible").boundingBox())!;
        expect(svg.y + svg.height).toBeLessThanOrEqual(height);
      } else {
        expect(map.y).toBeGreaterThanOrEqual(words.y + words.height - 1);
      }
    });
  }

  test("home has no horizontal overflow at tablet width", async ({ page }) => {
    await page.setViewportSize({ width: 768, height: 1024 });
    await page.goto("/", { waitUntil: "networkidle" });
    await expectNoHorizontalOverflow(page);
  });

  test("header carries four links plus a GitHub icon", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 1000 });
    await page.goto("/", { waitUntil: "networkidle" });
    const nav = page.getByRole("navigation", { name: "Primary" });
    await expect(nav.locator("a.site-header__link")).toHaveText([
      /Work/,
      /About/,
      /Résumé/,
      /Contact/,
    ]);
    await expect(nav.locator('a.site-header__link[href="/resume"]')).toHaveCount(1);
    await expect(
      nav.locator('a.site-header__link[href="/hire#contact"]'),
    ).toHaveCount(1);
    await expect(nav.getByRole("link", { name: "GitHub profile" })).toHaveCount(1);
    await expect(nav.getByText("The Show")).toHaveCount(0);
  });

  test("header marks the current route and keeps mobile Escape focus safe", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 1000 });
    await page.goto("/projects/khan", { waitUntil: "networkidle" });
    const primary = page.getByRole("navigation", { name: "Primary" });
    await expect(
      primary.locator('a.site-header__link[aria-current="page"]'),
    ).toHaveAttribute("href", "/projects");
    await expect(
      primary.locator('a.site-header__link[aria-current="page"]'),
    ).toHaveCount(1);

    await page.goto("/hire", { waitUntil: "networkidle" });
    await expect(
      primary.locator('a.site-header__link[aria-current="page"]'),
    ).toHaveAttribute("href", "/hire#contact");

    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/", { waitUntil: "networkidle" });
    const toggle = page.locator(".site-header__menubtn");
    await expect(toggle).toHaveAttribute("aria-label", "Open menu");
    await expect(toggle).toHaveAttribute("aria-expanded", "false");
    await toggle.click();
    await expect(toggle).toHaveAttribute("aria-label", "Close menu");
    await expect(toggle).toHaveAttribute("aria-expanded", "true");
    await expect(toggle).toHaveAttribute("aria-controls", "site-mobile-nav");
    await expect(page.locator("#site-mobile-nav")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(toggle).toHaveAttribute("aria-expanded", "false");
    await expect(page.locator("#site-mobile-nav")).toHaveCount(0);
    await expect(toggle).toBeFocused();
  });

  test("footer exposes real contact, identity, and machine-readable destinations", async ({
    page,
  }) => {
    await page.goto("/", { waitUntil: "networkidle" });
    const footer = page.locator(".cosmic-footer");
    await expect(
      footer.locator('a[href="mailto:hello@luke-the-duke.com"]'),
    ).toHaveCount(1);
    await expect(
      footer.locator('a[data-umami-event-source="contact"]').first(),
    ).toBeVisible();
    await expect(footer.locator('a[href="/projects"]')).toHaveCount(1);
    await expect(footer.locator('a[href="/about"]')).toHaveCount(1);
    await expect(footer.locator('a[href="/resume"]')).toHaveCount(2);
    await expect(footer.locator('a[href="/hire#contact"]')).toHaveCount(1);
    await expect(
      footer.locator('a[href="https://github.com/duketopceo"]'),
    ).toHaveCount(1);
    await expect(
      footer.locator('a[href="https://linkedin.com/in/lukekimball2789"]'),
    ).toHaveCount(1);

    for (const format of ["json", "markdown", "pdf"]) {
      await expect(
        footer.locator(`a[data-umami-event-format="${format}"]`),
      ).toHaveCount(1);
    }

    for (const href of [
      "/resume",
      "/resume.json",
      "/resume.md",
      "/resume.pdf",
      "/llms.txt",
    ]) {
      const response = await page.request.get(href);
      expect(response.status(), href).toBeLessThan(400);
    }
  });

  test("about carries #now and #contributions; hire carries #contact", async ({
    page,
  }) => {
    await page.goto("/about", { waitUntil: "networkidle" });
    await expect(page.locator("#now")).toHaveCount(1);
    await expect(page.locator("#contributions")).toHaveCount(1);
    await page.goto("/hire", { waitUntil: "networkidle" });
    await expect(page.locator("#contact")).toHaveCount(1);
  });

  test("dossiers with a demo carry a #demo section", async ({ page }) => {
    for (const slug of ["argus", "kurultai", "dayflow-linux", "openrouter"]) {
      await page.goto(`/projects/${slug}#demo`, { waitUntil: "networkidle" });
      await expect(page.locator("#demo")).toHaveCount(1);
    }
  });

  test("header and footer carry no status strip or repeated project list", async ({ page }) => {
    await page.goto("/", { waitUntil: "networkidle" });
    await expect(page.locator(".site-header__status")).toHaveCount(0);
    await expect(page.getByText("FIELD OPERATION")).toHaveCount(0);
    await expect(page.locator(".cosmic-footer__index")).toHaveCount(0);
    await expect(page.locator(".site-header__link")).toHaveCount(4);
  });

  test("external embeds carry accessible fallback metadata", async ({ page }) => {
    await page.goto("/about", { waitUntil: "domcontentloaded" });
    const embeds = page.locator("iframe");
    const count = await embeds.count();
    expect(count).toBeGreaterThan(0);
    for (let index = 0; index < count; index += 1) {
      await expect(embeds.nth(index)).toHaveAttribute("title", /.+/);
      await expect(embeds.nth(index)).toHaveAttribute("loading", "lazy");
    }
  });

  test("meaningful copy stays at or above the 12px floor", async ({ page }) => {
    const violations: string[] = [];

    for (const route of routes) {
      await page.goto(route.path, { waitUntil: "networkidle" });
      const routeViolations = await page.locator("main :not(svg):not(svg *)").evaluateAll(
        (elements) =>
          elements.flatMap((element) => {
            const style = getComputedStyle(element);
            const rect = element.getBoundingClientRect();
            const hasDirectText = Array.from(element.childNodes).some(
              (node) => node.nodeType === Node.TEXT_NODE && node.textContent?.trim(),
            );
            if (
              !hasDirectText ||
              style.visibility === "hidden" ||
              style.display === "none" ||
              rect.width === 0 ||
              rect.height === 0
            ) {
              return [];
            }
            const size = parseFloat(style.fontSize);
            return size < 12
              ? [`${element.tagName.toLowerCase()}.${element.className}: ${size}px`]
              : [];
          }),
      );
      violations.push(
        ...routeViolations.map((violation) => `${route.path} ${violation}`),
      );
    }

    expect(violations).toEqual([]);
  });

  test("keyboard focus changes to a visible indicator", async ({ page }) => {
    await page.goto("/hire", { waitUntil: "networkidle" });
    await page.keyboard.press("Tab");
    const focus = await page.evaluate(() => {
      const active = document.activeElement;
      if (!(active instanceof HTMLElement)) return null;
      const focusedStyle = getComputedStyle(active);
      const focused = {
        tag: active.tagName,
        focusVisible: active.matches(":focus-visible"),
        outlineWidth: focusedStyle.outlineWidth,
        outlineStyle: focusedStyle.outlineStyle,
        boxShadow: focusedStyle.boxShadow,
      };
      active.blur();
      const restingStyle = getComputedStyle(active);
      return {
        ...focused,
        restingOutlineWidth: restingStyle.outlineWidth,
        restingOutlineStyle: restingStyle.outlineStyle,
        restingBoxShadow: restingStyle.boxShadow,
      };
    });
    expect(focus).not.toBeNull();
    expect(focus!.tag).toMatch(/^(A|BUTTON)$/);
    expect(focus!.focusVisible).toBe(true);
    expect(
      focus!.outlineWidth !== focus!.restingOutlineWidth ||
        focus!.outlineStyle !== focus!.restingOutlineStyle ||
        focus!.boxShadow !== focus!.restingBoxShadow,
    ).toBe(true);
    expect(
      (focus!.outlineStyle !== "none" && focus!.outlineWidth !== "0px") ||
        focus!.boxShadow !== "none",
    ).toBe(true);
  });
});
