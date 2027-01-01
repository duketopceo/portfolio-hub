import { expect, test } from "@playwright/test";

const PRIVATE_REPOS = {
  cairn: "duketopceo/cairn",
  homelab: "duketopceo/homelab",
  kate: "duketopceo/kate",
  khan: "duketopceo/Khan",
  "luke-agents": "duketopceo/luke-agents",
  "operations-app": "duketopceo/operations-app",
  "pace-server": "duketopceo/Pace-Server",
  "personal-blog": "duketopceo/Luke-the-Duke-Blogger",
  "rts-skyrim": "duketopceo/RTS-Skyrim",
  "scooter-ios": "duketopceo/scooter-ios",
  "workspace-fork": "duketopceo/workspace-fork",
} as const;

const PRIVATE_SLUGS = Object.keys(PRIVATE_REPOS) as Array<
  keyof typeof PRIVATE_REPOS
>;

test.describe("production security boundaries", () => {
  test("public routes emit baseline security headers", async ({ request }) => {
    const response = await request.get("/");
    expect(response.status()).toBe(200);
    const headers = response.headers();
    expect(headers["x-powered-by"]).toBeUndefined();
    expect(headers["x-content-type-options"]).toBe("nosniff");
    expect(headers["x-frame-options"]).toBe("DENY");
    expect(headers["referrer-policy"]).toBe("strict-origin-when-cross-origin");
    expect(headers["permissions-policy"]).toContain("camera=()");
    expect(headers["cross-origin-opener-policy"]).toBe("same-origin");
  });

  test("unknown project and API slugs return 404", async ({ request }) => {
    for (const path of [
      "/projects/not-a-project",
      "/api/activity/%3Cscript%3E",
      "/api/github/repo/..%2f..%2fpackage.json/summary",
      "/api/github/repo/%3Cscript%3Ealert(1)%3C%2Fscript%3E/summary",
    ]) {
      const response = await request.get(path);
      expect(response.status(), path).toBe(404);
    }
  });

  test("unsupported HTTP methods do not expose internals", async ({ request }) => {
    const trace = await request.fetch("/api/health", { method: "TRACE" });
    expect([405, 500]).toContain(trace.status());
    expect(await trace.text()).not.toContain("TypeError");

    for (const method of ["POST", "PUT", "PATCH", "DELETE"]) {
      const response = await request.fetch("/api/health", { method });
      expect(response.status(), method).toBe(405);
    }
  });

  test("private project summary stays on curated fallback data", async ({
    request,
  }) => {
    const response = await request.get("/api/github/repo/Khan/summary");
    expect(response.status()).toBe(200);
    const body = (await response.json()) as Record<string, unknown>;
    expect(body.private).toBe(true);
    expect(body.githubPath).toBeUndefined();
    expect(JSON.stringify(body)).not.toContain("github.com/duketopceo/Khan");
  });

  test("private dossiers carry no github.com URL", async ({ request }) => {
    for (const slug of ["kate", "pace-server", "khan"]) {
      const response = await request.get(`/projects/${slug}`);
      expect(response.status(), slug).toBe(200);
      // Public profile links are allowed in HTML and escaped RSC payloads; a
      // repository URL is not.
      expect(await response.text(), slug).not.toMatch(
        /github\.com\/(?!duketopceo(?:\\?["'?#]|$))/i,
      );
    }
  });

  test("all eleven private dossiers render no activity, README, SHOWCASE, or repository metadata", async ({
    request,
  }) => {
    for (const slug of PRIVATE_SLUGS) {
      const repoPath = PRIVATE_REPOS[slug];
      const response = await request.get(`/projects/${slug}`);
      expect(response.status(), slug).toBe(200);
      const html = await response.text();

      expect(html, slug).not.toContain("GitHub activity");
      expect(html, slug).not.toContain("dossier-timeline");
      expect(html, slug).not.toContain('id="dossier-readme-');
      expect(html, slug).not.toContain('id="dossier-showcase-');
      expect(html, slug).not.toContain("Last activity");
      expect(html, slug).not.toContain("SHOWCASE.md");
      expect(html.toLowerCase(), slug).not.toContain(
        `github.com/${repoPath.toLowerCase()}`,
      );
    }
  });

  test("private dossier RSC payloads carry no repository identifier or URL", async ({
    request,
  }) => {
    for (const slug of PRIVATE_SLUGS) {
      const repoPath = PRIVATE_REPOS[slug];
      const response = await request.get(`/projects/${slug}`, {
        headers: { RSC: "1" },
      });
      expect(response.status(), `${slug} RSC`).toBe(200);
      expect(response.headers()["content-type"], `${slug} RSC`).toContain(
        "text/x-component",
      );
      const payload = await response.text();

      expect(payload, `${slug} RSC`).not.toContain("GitHub activity");
      expect(payload, `${slug} RSC`).not.toContain("dossier-timeline");
      expect(payload, `${slug} RSC`).not.toContain('id="dossier-readme-');
      expect(payload, `${slug} RSC`).not.toContain('id="dossier-showcase-');
      expect(payload, `${slug} RSC`).not.toContain("SHOWCASE.md");
      expect(payload, `${slug} RSC`).not.toContain('"repoName"');
      expect(payload, `${slug} RSC`).not.toContain('"repoOwner"');
      expect(payload.toLowerCase(), `${slug} RSC`).not.toContain(
        `github.com/${repoPath.toLowerCase()}`,
      );
    }
  });

  test("U15 private dossier views expose no activity, README, or repository identifiers", async ({
    page,
  }) => {
    for (const slug of ["kate", "pace-server", "khan"] as const) {
      await page.goto(`/projects/${slug}`, { waitUntil: "networkidle" });
      await expect(
        page.getByText("GitHub activity", { exact: true }),
        slug,
      ).toHaveCount(0);
      await expect(
        page.getByText("Last activity", { exact: true }),
        slug,
      ).toHaveCount(0);
      await expect(
        page.locator('[id^="dossier-readme-"]'),
        slug,
      ).toHaveCount(0);
      await expect(
        page.getByText("Read documentation", { exact: true }),
        slug,
      ).toHaveCount(0);

      const html = await page.content();
      expect(html, slug).not.toContain("repoName");
      expect(html, slug).not.toContain("repoOwner");
      expect(html.toLowerCase(), slug).not.toContain(
        `github.com/${PRIVATE_REPOS[slug].toLowerCase()}`,
      );

      const githubHrefs = await page
        .locator('a[href^="https://github.com/"]')
        .evaluateAll((links) =>
          links.map((link) => link.getAttribute("href")!),
        );
      for (const href of githubHrefs) {
        expect(href, `${slug} ${href}`).toMatch(
          /^https:\/\/github\.com\/duketopceo\/?(?:[?#].*)?$/i,
        );
      }
    }
  });

  test("activity and repository APIs expose no private entries or metadata", async ({
    request,
  }) => {
    const activityResponse = await request.get("/api/activity");
    expect(activityResponse.status()).toBe(200);
    expect(activityResponse.headers()["content-type"]).toContain(
      "application/json",
    );
    const activity = (await activityResponse.json()) as {
      repos: Array<{ slug: string; private: boolean }>;
      lines: Array<{ slug: string; private: boolean }>;
    };
    const activityJson = JSON.stringify(activity);
    expect(activity.repos.every((repo) => !repo.private)).toBe(true);
    expect(activity.lines.every((line) => !line.private)).toBe(true);

    const privateActivityResponse = await request.get("/api/activity/khan");
    expect(privateActivityResponse.status()).toBe(200);
    expect(privateActivityResponse.headers()["content-type"]).toContain(
      "application/json",
    );
    const privateActivity = (await privateActivityResponse.json()) as Record<
      string,
      unknown
    >;
    expect(privateActivity).toMatchObject({
      slug: "khan",
      private: true,
      items: [],
      days: [],
      source: "empty",
    });
    expect(privateActivity).not.toHaveProperty("repoName");
    expect(privateActivity).not.toHaveProperty("repoOwner");
    expect(privateActivity).not.toHaveProperty("stars");
    expect(privateActivity).not.toHaveProperty("forks");
    expect(privateActivity).not.toHaveProperty("openIssues");
    expect(JSON.stringify(privateActivity)).not.toContain(
      "github.com/duketopceo/Khan",
    );

    const reposResponse = await request.get("/api/repos");
    expect(reposResponse.status()).toBe(200);
    expect(reposResponse.headers()["content-type"]).toContain(
      "application/json",
    );
    const repos = (await reposResponse.json()) as {
      count: number;
      projects: Array<{ slug: string }>;
    };
    const reposJson = JSON.stringify(repos);
    expect(repos.count).toBe(repos.projects.length);
    expect(repos.projects.some((project) => project.slug === "kurultai")).toBe(
      true,
    );

    for (const slug of PRIVATE_SLUGS) {
      expect(activityJson, slug).not.toContain(`"slug":"${slug}"`);
      expect(activityJson, slug).not.toContain(`/projects/${slug}`);
      expect(reposJson, slug).not.toContain(`"slug":"${slug}"`);
      expect(reposJson.toLowerCase(), slug).not.toContain(
        `github.com/${PRIVATE_REPOS[slug].toLowerCase()}`,
      );
    }
  });

  test("home, a film dossier, and /hire raise no CSP violation", async ({
    page,
  }) => {
    await page.addInitScript(() => {
      const w = window as unknown as { __csp: string[] };
      w.__csp = [];
      document.addEventListener("securitypolicyviolation", (event) => {
        w.__csp.push(`${event.violatedDirective} ${event.blockedURI}`);
      });
    });
    for (const path of ["/", "/projects/kurultai", "/hire"]) {
      await page.goto(path, { waitUntil: "load" });
      if (path === "/hire") {
        // The backdrop mounts on idle and creates its canvas after that; wait
        // for it so any CSP violation from its setup is inside the window. A
        // runner without WebGL never gets a canvas; the CSP check still runs.
        await page
          .waitForSelector(".hire-backdrop canvas", { timeout: 10_000 })
          .catch(() => undefined);
      }
      await page.waitForTimeout(1000);
      const violations = await page.evaluate(
        () => (window as unknown as { __csp: string[] }).__csp,
      );
      expect(violations, path).toEqual([]);
    }
  });
});
