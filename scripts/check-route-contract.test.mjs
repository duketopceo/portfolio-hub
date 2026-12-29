import { readFileSync } from "node:fs";
import { createServer } from "node:http";
import { describe, expect, it } from "vitest";
import { listedProjects } from "../src/lib/catalog";
import {
  checkAll,
  checkRenderedProjectsAnalytics,
  checkRouteContract,
  resolveAnchorExpectation,
  validateAnalyticsMigration,
  validateRouteFixture,
} from "./check-route-contract.mjs";

const realRouteFixture = JSON.parse(
  readFileSync(new URL("../tests/fixtures/route-contract.json", import.meta.url), "utf8"),
);
const realAnalyticsFixture = JSON.parse(
  readFileSync(
    new URL("../tests/fixtures/analytics-migration.json", import.meta.url),
    "utf8",
  ),
);

function clone(value) {
  return structuredClone(value);
}

const miniGroups = [
  "evals-routing",
  "retrieval-memory",
  "agents-computer-use",
  "desktop-devtools",
  "platforms-web",
  "mobile-apps",
  "hardware-sim",
];

function eventMarkup() {
  return `
    <input data-umami-event="catalog-search">
    <button data-umami-event-group="all" data-umami-event="catalog-filter">All</button>
    <button data-umami-event="catalog-status" data-umami-event-status="all">All</button>
    <a data-umami-event-kind="dossier" data-umami-event-slug="alpha" data-umami-event="lead-card-open">Lead</a>
    <a data-umami-event="survey-file-open" data-umami-event-kind="dossier" data-umami-event-slug="beta">Archive</a>
    <button id="catalog-view-map" aria-pressed="false">Map</button>`;
}

function mapEventMarkup() {
  return `
    ${miniGroups
      .map(
        (group) =>
          `<g data-umami-event="gravity-group" data-umami-event-group="${group}"></g>`,
      )
      .join("\n")}
    <a data-umami-event-slug="alpha" data-umami-event="gravity-lead-open">Gravity lead</a>`;
}

function miniMapPage() {
  return miniPage("/projects").replace(
    "</body>",
    `${mapEventMarkup()}\n</body>`,
  );
}

function miniMapRenderer() {
  return async () => miniMapPage();
}

function miniPage(path, { canonical = true, description = true, og = true } = {}) {
  const projects = path === "/projects";
  const title = projects ? "Work · Example" : "Example · Applied AI";
  const desc = projects ? "Project catalog" : "Root description";
  return `<!doctype html>
<html><head>
  <title>${title}</title>
  ${description ? `<meta content="${desc}" name="description">` : ""}
  <meta content="index, follow" name="robots">
  <meta name="googlebot" content="index, follow">
  ${canonical && projects ? '<link href="https://example.test/projects" rel="canonical">' : ""}
  <meta content="Example" property="og:title">
  ${og ? '<meta content="https://example.test/brand/og-image.png" property="og:image">' : ""}
  <meta name="twitter:card" content="summary_large_image">
</head><body>
  <h1>${projects ? "Work" : "Example"}</h1>
  ${projects ? '<a href="/projects#catalog">Catalog</a><a href="/projects#earlier-work">Earlier</a>' : ""}
  ${projects ? '<section id="catalog"><h2>Catalog</h2></section><section id="earlier-work"></section>' : ""}
  ${projects ? eventMarkup() : ""}
</body></html>`;
}

function miniFixture() {
  const metadata = (path) => {
    const projects = path === "/projects";
    return {
      title: projects ? "Work · Example" : "Example · Applied AI",
      description: projects ? "Project catalog" : "Root description",
      robots: "index, follow",
      googlebot: "index, follow",
      canonical: projects ? "https://example.test/projects" : null,
      openGraph: {
        "og:title": "Example",
        "og:image": "https://example.test/brand/og-image.png",
      },
      twitter: { "twitter:card": "summary_large_image" },
      jsonLdTypes: [],
    };
  };
  return {
    version: 1,
    origin: "https://example.test",
    routes: [
      {
        id: "html:/",
        path: "/",
        kind: "html",
        status: 200,
        contentType: "text/html",
        metadata: metadata("/"),
        anchors: [],
        body: { contains: ["Example"] },
      },
      {
        id: "html:/projects",
        path: "/projects",
        kind: "html",
        status: 200,
        contentType: "text/html",
        metadata: metadata("/projects"),
        anchors: ["catalog", "earlier-work"],
        body: { contains: ["Work"] },
      },
      {
        id: "machine:/api/health",
        path: "/api/health",
        kind: "machine",
        status: 200,
        contentType: "application/json",
        body: { jsonValues: { ok: true } },
      },
      {
        id: "machine:/sitemap.xml",
        path: "/sitemap.xml",
        kind: "machine",
        status: 200,
        contentType: "application/xml",
        body: { contains: ["<urlset"] },
      },
    ],
    redirects: [
      {
        id: "old",
        source: "/old",
        destination: "/projects#earlier-work",
        status: 308,
      },
    ],
    anchorContracts: [
      { path: "/projects", id: "catalog", referencedBy: "test link" },
      { path: "/projects", id: "earlier-work", referencedBy: "test redirect" },
    ],
    sitemap: {
      path: "/sitemap.xml",
      urls: [
        "https://example.test",
        "https://example.test/projects",
        "https://example.test/resume.json",
      ],
    },
  };
}

function miniResponses() {
  return {
    "/": {
      status: 200,
      contentType: "text/html; charset=utf-8",
      body: miniPage("/"),
    },
    "/projects": {
      status: 200,
      contentType: "text/html; charset=utf-8",
      body: miniPage("/projects"),
    },
    "/api/health": {
      status: 200,
      contentType: "application/json; charset=utf-8",
      body: JSON.stringify({ ok: true }),
    },
    "/sitemap.xml": {
      status: 200,
      contentType: "application/xml",
      body: `<?xml version="1.0"?><urlset>${[
        "https://example.test",
        "https://example.test/projects",
        "https://example.test/resume.json",
      ]
        .map((url) => `<url><loc>${url}</loc></url>`)
        .join("")}</urlset>`,
    },
    "/old": {
      status: 308,
      headers: { location: "/projects#earlier-work" },
      body: "",
    },
  };
}

async function startServer(responses) {
  const server = createServer((request, response) => {
    const path = new URL(request.url, "http://local.test").pathname;
    const result = responses[path] ?? {
      status: 404,
      contentType: "text/plain",
      body: "not found",
    };
    response.writeHead(result.status, {
      ...(result.contentType ? { "content-type": result.contentType } : {}),
      ...(result.headers ?? {}),
    });
    response.end(result.body ?? "");
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const address = server.address();
  return {
    base: `http://127.0.0.1:${address.port}`,
    async close() {
      await new Promise((resolve, reject) =>
        server.close((error) => (error ? reject(error) : resolve())),
      );
    },
  };
}

async function withMini(run, mutate) {
  const fixture = miniFixture();
  const responses = miniResponses();
  mutate?.({ fixture, responses });
  const server = await startServer(responses);
  try {
    return await run({ base: server.base, fixture, responses });
  } finally {
    await server.close();
  }
}

describe("route contract checker", () => {
  it("passes a miniature route and analytics fixture", async () => {
    const result = await withMini(({ base, fixture }) =>
      checkAll({
        base,
        routeFixture: fixture,
        analyticsFixture: realAnalyticsFixture,
        renderMap: miniMapRenderer(),
      }),
    );
    expect(result.ok, JSON.stringify(result, null, 2)).toBe(true);
    expect(result.routes.counts).toMatchObject({
      routes: 4,
      metadataRoutes: 2,
      redirects: 1,
      anchorContracts: 2,
      sitemapUrls: 3,
    });
    expect(result.renderedAnalytics.counts.events).toBe(7);
  });

  it("verifies conditional map-only anchors in the rendered map view", async () => {
    const fixture = miniFixture();
    const projects = fixture.routes.find((route) => route.path === "/projects");
    projects.conditions = { view: "list" };
    projects.anchors = [
      ...projects.anchors,
      "gravity-list-full-evals-routing",
    ];
    fixture.conditionalAnchorRules = [
      {
        id: "projects-map-only-anchors",
        anchorPattern: "^gravity-list-full-",
        absentWhen: { view: "list" },
        presentWhen: { view: "map" },
      },
    ];
    const mapWithAnchor = () =>
      miniMapPage().replace(
        "</body>",
        '<section id="gravity-list-full-evals-routing"></section></body>',
      );
    const passing = await withMini(
      ({ base, fixture: routeFixture }) =>
        checkRouteContract({
          base,
          fixture: routeFixture,
          renderMap: async () => mapWithAnchor(),
        }),
      ({ fixture: routeFixture }) => {
        Object.assign(routeFixture, fixture);
      },
    );
    expect(passing.ok, JSON.stringify(passing, null, 2)).toBe(true);
    expect(passing.counts.mapViews).toBe(1);

    const failing = await withMini(
      ({ base, fixture: routeFixture }) =>
        checkRouteContract({
          base,
          fixture: routeFixture,
          renderMap: async () => miniMapPage(),
        }),
      ({ fixture: routeFixture }) => {
        Object.assign(routeFixture, fixture);
      },
    );
    expect(failing.ok).toBe(false);
    expect(failing.errors.join("\n")).toMatch(
      /route \/projects map view: anchor #gravity-list-full-evals-routing appears 0 times, expected 1/,
    );
  });

  it("fails a route that remains in the sitemap but returns 404", async () => {
    const result = await withMini(
      ({ base, fixture }) => checkRouteContract({ base, fixture }),
      ({ responses }) => {
        responses["/projects"] = {
          status: 404,
          contentType: "text/html",
          body: miniPage("/projects"),
        };
      },
    );
    expect(result.ok).toBe(false);
    expect(result.errors.join("\n")).toMatch(
      /route \/projects: status is 404, expected 200/,
    );
    // The fixture and response sitemap both still list /projects.
    expect(result.errors.join("\n")).not.toMatch(/sitemap: URL set differs/);
  });

  it("fails missing canonical, description, and Open Graph metadata", async () => {
    const result = await withMini(
      ({ base, fixture }) => checkRouteContract({ base, fixture }),
      ({ responses }) => {
        responses["/projects"] = {
          status: 200,
          contentType: "text/html",
          body: miniPage("/projects", {
            canonical: false,
            description: false,
            og: false,
          }),
        };
      },
    );
    const errors = result.errors.join("\n");
    expect(result.ok).toBe(false);
    expect(errors).toMatch(/metadata description/);
    expect(errors).toMatch(/metadata canonical/);
    expect(errors).toMatch(/metadata openGraph/);
  });

  it("fails an anchor-only target even while links to it remain", async () => {
    let linkSurvives = false;
    const result = await withMini(
      ({ base, fixture }) => checkRouteContract({ base, fixture }),
      ({ responses }) => {
        responses["/projects"].body = miniPage("/projects").replace(
          '<section id="catalog">',
          "<section>",
        );
        linkSurvives =
          responses["/projects"].body.includes('href="/projects#catalog"');
      },
    );
    const errors = result.errors.join("\n");
    expect(result.ok).toBe(false);
    expect(errors).toMatch(/required anchor #catalog is missing/);
    expect(errors).toMatch(/anchor \/projects#catalog: target is missing/);
    expect(linkSurvives).toBe(true);
  });

  it("fails redirect status and location drift", async () => {
    const result = await withMini(
      ({ base, fixture }) => checkRouteContract({ base, fixture }),
      ({ responses }) => {
        responses["/old"] = {
          status: 307,
          headers: { location: "/projects#wrong" },
          body: "",
        };
      },
    );
    const errors = result.errors.join("\n");
    expect(result.ok).toBe(false);
    expect(errors).toMatch(/redirect \/old: status is 307, expected 308/);
    expect(errors).toMatch(/redirect \/old: location is "\/projects#wrong"/);
  });

  it("fails a sitemap omission even while the route itself is healthy", async () => {
    const result = await withMini(
      ({ base, fixture }) => checkRouteContract({ base, fixture }),
      ({ responses }) => {
        responses["/sitemap.xml"].body = `<?xml version="1.0"?><urlset><url><loc>https://example.test</loc></url><url><loc>https://example.test/resume.json</loc></url></urlset>`;
      },
    );
    expect(result.ok).toBe(false);
    expect(result.errors.join("\n")).toMatch(
      /sitemap: URL set differs.*https:\/\/example\.test\/projects/,
    );
  });
});

describe("analytics migration contract", () => {
  it("rejects a renamed gravity control without a successor", () => {
    const fixture = clone(realAnalyticsFixture);
    const group = fixture.controls.find((control) => control.id === "home.gravity.group");
    group.migration.successors = [];
    const result = validateAnalyticsMigration(fixture);
    expect(result.ok).toBe(false);
    expect(result.errors.join("\n")).toMatch(/group-select/);
  });

  it("rejects an altered /projects event name", () => {
    const fixture = clone(realAnalyticsFixture);
    const entry = fixture.preservedProjectsProtocol.events.find(
      (event) => event.event === "catalog-filter",
    );
    entry.event = "group-filter";
    const result = validateAnalyticsMigration(fixture);
    expect(result.ok).toBe(false);
    expect(result.errors.join("\n")).toMatch(/catalog-filter/);
  });

  it("rejects altered /projects payload meaning", () => {
    const fixture = clone(realAnalyticsFixture);
    const entry = fixture.preservedProjectsProtocol.events.find(
      (event) => event.event === "catalog-status",
    );
    entry.properties = { status: "status" };
    const result = validateAnalyticsMigration(fixture);
    expect(result.ok).toBe(false);
    expect(result.errors.join("\n")).toMatch(
      /\/projects protocol catalog-status payload/,
    );
  });

  it("rejects a navigator destination that loses the group query", () => {
    const fixture = clone(realAnalyticsFixture);
    fixture.capabilityGroups[0].navigatorDestination = "/projects";
    const result = validateAnalyticsMigration(fixture);
    expect(result.ok).toBe(false);
    expect(result.errors.join("\n")).toMatch(
      /navigator destination must be \/projects\?group=evals-routing/,
    );
  });

  it("checks event names and payload attributes in rendered /projects HTML", async () => {
    const responses = miniResponses();
    responses["/projects"].body = miniPage("/projects").replace(
      'data-umami-event-group="all"',
      'data-umami-event-group="all" data-umami-event-extra="unexpected"',
    );
    const server = await startServer(responses);
    try {
      const result = await checkRenderedProjectsAnalytics({
        base: server.base,
        analyticsFixture: realAnalyticsFixture,
        renderMap: miniMapRenderer(),
      });
      expect(result.ok).toBe(false);
      expect(result.errors.join("\n")).toMatch(
        /catalog-filter properties are \["extra","group"\]/,
      );
    } finally {
      await server.close();
    }
  });

  it("fails when map-only events are mounted in list view", async () => {
    const responses = miniResponses();
    responses["/projects"].body = `${miniPage("/projects")}${mapEventMarkup()}`;
    const server = await startServer(responses);
    try {
      const result = await checkRenderedProjectsAnalytics({
        base: server.base,
        analyticsFixture: realAnalyticsFixture,
        renderMap: miniMapRenderer(),
      });
      expect(result.ok).toBe(false);
      expect(result.errors.join("\n")).toMatch(
        /list: map-only event gravity-group must be absent/,
      );
      expect(result.errors.join("\n")).toMatch(
        /list: map-only event gravity-lead-open must be absent/,
      );
    } finally {
      await server.close();
    }
  });

  it("fails when map selection does not render the map-only protocol", async () => {
    const responses = miniResponses();
    const server = await startServer(responses);
    try {
      const result = await checkRenderedProjectsAnalytics({
        base: server.base,
        analyticsFixture: realAnalyticsFixture,
        renderMap: async () => miniPage("/projects"),
      });
      expect(result.ok).toBe(false);
      expect(result.errors.join("\n")).toMatch(
        /rendered \/projects map: missing gravity-group/,
      );
      expect(result.errors.join("\n")).toMatch(
        /gravity-group evals-routing appears 0 times, expected 1/,
      );
    } finally {
      await server.close();
    }
  });

  it("fails when the map payload names an unknown capability", async () => {
    const responses = miniResponses();
    const server = await startServer(responses);
    try {
      const result = await checkRenderedProjectsAnalytics({
        base: server.base,
        analyticsFixture: realAnalyticsFixture,
        renderMap: async () =>
          miniMapPage().replace(
            'data-umami-event-group="hardware-sim"',
            'data-umami-event-group="unknown-group"',
          ),
      });
      expect(result.ok).toBe(false);
      expect(result.errors.join("\n")).toMatch(
        /gravity-group has unknown group "unknown-group"/,
      );
      expect(result.errors.join("\n")).toMatch(
        /gravity-group hardware-sim appears 0 times, expected 1/,
      );
    } finally {
      await server.close();
    }
  });

  it("requires the /projects protocol events in their declared views", () => {
    const fixture = clone(realAnalyticsFixture);
    const gravity = fixture.preservedProjectsProtocol.events.find(
      (event) => event.event === "gravity-group",
    );
    gravity.view = "list";
    const result = validateAnalyticsMigration(fixture);
    expect(result.ok).toBe(false);
    expect(result.errors.join("\n")).toMatch(
      /gravity-group: view is "list", expected "map"/,
    );
  });
});

describe("real U16 fixtures", () => {
  it("inventories 35 dossiers, unlinked machine routes, and anchor-only targets", () => {
    expect(validateRouteFixture(realRouteFixture)).toEqual([]);
    expect(realRouteFixture.baseline.dossierSlugs).toHaveLength(35);
    expect(new Set(realRouteFixture.baseline.dossierSlugs).size).toBe(35);
    const dossierRoutes = realRouteFixture.routes.filter(
      (route) =>
        route.kind === "html" &&
        /^\/projects\/[^/]+$/.test(route.path) &&
        route.path !== "/projects/sphere",
    );
    expect(dossierRoutes).toHaveLength(35);
    for (const path of [
      "/api/activity",
      "/api/activity/not-a-project",
      "/api/github/pulls",
      "/resume.md",
      "/resume.pdf",
      "/llms.txt",
      "/openrouter/api/bakeoff",
    ]) {
      expect(realRouteFixture.routes.some((route) => route.path === path)).toBe(true);
    }
    expect(realRouteFixture.discovery.independentOf).toBe("scripts/site-map.mjs");
    expect(realRouteFixture.redirects).toHaveLength(64);
    expect(realRouteFixture.sitemap.urls).toHaveLength(44);
    for (const key of [
      "/projects#project-catalog",
      "/projects#earlier-work",
      "/about#now",
      "/about#contributions",
      "/hire#contact",
      "/projects/argus#evidence",
      "/projects/argus#video",
      "/projects/argus#demo",
      "/projects/kurultai#demo",
      "/projects/dayflow-linux#demo",
      "/projects/openrouter#demo",
      "/projects/kate#components",
      "/projects/agent-zero-plugins#components",
    ]) {
      expect(
        realRouteFixture.anchorContracts.some(
          (anchor) => `${anchor.path}#${anchor.id}` === key,
        ),
        key,
      ).toBe(true);
    }
  });

  it("keeps dynamic activity anchors out of the deterministic route baseline", () => {
    const dynamic = realRouteFixture.routes.flatMap((route) =>
      (route.anchors ?? [])
        .filter((anchor) => /^(?:activity-|timeline-)/.test(anchor))
        .map((anchor) => `${route.path}#${anchor}`),
    );
    expect(dynamic).toEqual([]);
  });

  it("tracks the public repository API count after the privacy boundary", () => {
    const api = realRouteFixture.routes.find(
      (route) => route.path === "/api/repos",
    );
    const publicCount = listedProjects().filter((project) => !project.private)
      .length;
    expect(api.body.jsonValues.count).toBe(publicCount);
    expect(api.body.jsonArrays.projects).toBe(publicCount);
  });

  it("keeps all seven navigator destinations and the /projects protocol exact", () => {
    expect(validateAnalyticsMigration(realAnalyticsFixture).ok).toBe(true);
    expect(realAnalyticsFixture.capabilityGroups).toHaveLength(7);
    for (const group of realAnalyticsFixture.capabilityGroups) {
      expect(group.navigatorDestination).toBe(`/projects?group=${group.id}`);
    }
    expect(
      realAnalyticsFixture.newEvents.map((entry) => entry.event).sort(),
    ).toEqual(["group-select", "moon-open", "preview-open"]);
    expect(realAnalyticsFixture.preservedProjectsProtocol).toMatchObject({
      surface: "/projects",
      unchanged: true,
    });
    expect(
      realAnalyticsFixture.preservedProjectsProtocol.events.map(
        (entry) => entry.event,
      ),
    ).toEqual([
      "catalog-search",
      "catalog-filter",
      "catalog-status",
      "lead-card-open",
      "survey-file-open",
      "gravity-group",
      "gravity-lead-open",
    ]);
    const homeGroup = realAnalyticsFixture.controls.find(
      (control) => control.id === "home.gravity.group",
    );
    const homeLead = realAnalyticsFixture.controls.find(
      (control) => control.id === "home.gravity.lead",
    );
    expect(homeGroup.migration.successors[0]).toMatchObject({
      event: "group-select",
      destination: "/projects?group={group}",
    });
    expect(
      homeLead.migration.successors.map((successor) => successor.event).sort(),
    ).toEqual(["moon-open", "preview-open"]);
    for (const retired of realAnalyticsFixture.retiredControls) {
      expect(retired.approvedRemoval).toBe(true);
    }
    expect(
      realAnalyticsFixture.controls.find(
        (control) => control.id === "planet.orbit-marker",
      ).baseline.renderedInBaseline,
    ).toBe(false);
  });
});
const conditionalAnchorRules = [
  {
    id: "deployment-services",
    anchorPattern: "^dossier-services-[^/]+$",
    presentWhen: { hasDeploymentRows: true },
    absentWhen: { hasDeploymentRows: false },
  },
  {
    id: "full-case-study-sections",
    anchorPattern: "^case-(?:problem|approach|result)-[^/]+$",
    presentWhen: { showcaseEligible: false },
    absentWhen: { showcaseEligible: true },
  },
];

function makeFixture({
  anchors = ["dossier-services-alpha", "case-problem-alpha"],
  conditions = { hasDeploymentRows: false, showcaseEligible: true },
  rules = conditionalAnchorRules,
} = {}) {
  return {
    version: 1,
    conditionalAnchorRules: rules,
    routes: [
      {
        id: "html:/projects/alpha",
        path: "/projects/alpha",
        kind: "html",
        status: 200,
        contentType: "text/html",
        anchors: ["always", ...anchors],
        conditions,
        body: { contains: ["Alpha"] },
      },
      {
        id: "machine:/sitemap.xml",
        path: "/sitemap.xml",
        kind: "machine",
        status: 200,
        contentType: "application/xml",
        anchors: [],
      },
    ],
    redirects: [],
    anchorContracts: [],
    sitemap: { path: "/sitemap.xml", urls: [] },
  };
}

function fetchFor(renderedAnchors) {
  return async (url) => {
    const path = new URL(url).pathname;
    if (path === "/sitemap.xml") {
      return new Response("<urlset></urlset>", {
        status: 200,
        headers: { "content-type": "application/xml" },
      });
    }
    const ids = ["always", ...renderedAnchors]
      .map((id) => `<section id="${id}"></section>`)
      .join("");
    return new Response(
      `<!doctype html><html><body><p>Alpha</p>${ids}</body></html>`,
      {
        status: 200,
        headers: { "content-type": "text/html; charset=utf-8" },
      },
    );
  };
}

async function check({ fixture, renderedAnchors }) {
  return checkRouteContract({
    base: "http://fixture.test",
    fixture,
    fetchImpl: fetchFor(renderedAnchors),
  });
}

describe("resolveAnchorExpectation", () => {
  it("requires services only when deployment rows exist", () => {
    expect(
      resolveAnchorExpectation(
        "dossier-services-alpha",
        { hasDeploymentRows: true },
        conditionalAnchorRules,
      ).status,
    ).toBe("required");
    expect(
      resolveAnchorExpectation(
        "dossier-services-alpha",
        { hasDeploymentRows: false },
        conditionalAnchorRules,
      ).status,
    ).toBe("absent");
  });

  it("requires full case-study sections only when not showcase eligible", () => {
    expect(
      resolveAnchorExpectation(
        "case-problem-alpha",
        { showcaseEligible: false },
        conditionalAnchorRules,
      ).status,
    ).toBe("required");
    expect(
      resolveAnchorExpectation(
        "case-problem-alpha",
        { showcaseEligible: true },
        conditionalAnchorRules,
      ).status,
    ).toBe("absent");
  });

  it("leaves anchors outside conditional rules required", () => {
    expect(
      resolveAnchorExpectation(
        "case-study",
        { showcaseEligible: true },
        conditionalAnchorRules,
      ),
    ).toEqual({ status: "required", rule: null });
  });
});

describe("checkRouteContract conditional anchors", () => {
  it("accepts absent services and full case-study sections for an eligible project", async () => {
    const result = await check({
      fixture: makeFixture(),
      renderedAnchors: [],
    });
    expect(result).toMatchObject({ ok: true, errors: [] });
  });

  it("accepts services and full case-study sections when their conditions require them", async () => {
    const result = await check({
      fixture: makeFixture({
        conditions: { hasDeploymentRows: true, showcaseEligible: false },
      }),
      renderedAnchors: ["dossier-services-alpha", "case-problem-alpha"],
    });
    expect(result).toMatchObject({ ok: true, errors: [] });
  });

  it("fails when a conditionally required services anchor is missing", async () => {
    const result = await check({
      fixture: makeFixture({
        conditions: { hasDeploymentRows: true, showcaseEligible: true },
      }),
      renderedAnchors: [],
    });
    expect(result.ok).toBe(false);
    expect(result.errors.join("\n")).toMatch(
      /conditional anchor #dossier-services-alpha is missing/,
    );
  });

  it("fails when a conditionally forbidden services anchor is rendered", async () => {
    const result = await check({
      fixture: makeFixture(),
      renderedAnchors: ["dossier-services-alpha"],
    });
    expect(result.ok).toBe(false);
    expect(result.errors.join("\n")).toMatch(
      /conditional anchor #dossier-services-alpha must be absent/,
    );
  });

  it("fails when condensed case-study sections are rendered for an eligible project", async () => {
    const result = await check({
      fixture: makeFixture(),
      renderedAnchors: ["case-problem-alpha"],
    });
    expect(result.ok).toBe(false);
    expect(result.errors.join("\n")).toMatch(
      /conditional anchor #case-problem-alpha must be absent/,
    );
  });

  it("fails when full case-study sections are missing for an ineligible project", async () => {
    const result = await check({
      fixture: makeFixture({
        conditions: { hasDeploymentRows: false, showcaseEligible: false },
      }),
      renderedAnchors: [],
    });
    expect(result.ok).toBe(false);
    expect(result.errors.join("\n")).toMatch(
      /conditional anchor #case-problem-alpha is missing/,
    );
  });
});

describe("validateRouteFixture conditional anchor schema", () => {
  it("accepts the proposed conditional rules and route conditions", () => {
    expect(validateRouteFixture(makeFixture())).toEqual([]);
  });

  it("rejects an invalid anchor pattern", () => {
    const fixture = makeFixture();
    fixture.conditionalAnchorRules = [
      { ...conditionalAnchorRules[0], anchorPattern: "[" },
    ];
    expect(validateRouteFixture(fixture).join("\n")).toMatch(
      /invalid anchorPattern/,
    );
  });

  it("rejects nested condition values", () => {
    const fixture = makeFixture({
      conditions: { hasDeploymentRows: { value: false } },
    });
    expect(validateRouteFixture(fixture).join("\n")).toMatch(
      /conditions must be a flat object/,
    );
  });
});