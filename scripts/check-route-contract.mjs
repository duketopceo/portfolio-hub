#!/usr/bin/env node
/**
 * U16 preservation gate. Discovers nothing: every request comes from the two
 * checked-in fixtures, so a route cannot disappear merely because a sitemap or
 * another page stopped linking to it.
 */
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { isDeepStrictEqual } from "node:util";

const DEFAULT_BASE = process.env.ROUTE_CONTRACT_BASE ?? "http://127.0.0.1:3100";
const DEFAULT_ROUTE_FIXTURE = "tests/fixtures/route-contract.json";
const DEFAULT_ANALYTICS_FIXTURE = "tests/fixtures/analytics-migration.json";
const REQUIRED_GROUPS = [
  "evals-routing",
  "retrieval-memory",
  "agents-computer-use",
  "desktop-devtools",
  "platforms-web",
  "mobile-apps",
  "hardware-sim",
];
const REQUIRED_NEW_EVENTS = ["group-select", "moon-open", "preview-open"];
const PROJECT_PROTOCOL = [
  ["catalog-search", {}, "list"],
  ["catalog-filter", { group: "capability ID or all" }, "list"],
  ["catalog-status", { status: "all | live | released | experiment" }, "list"],
  ["lead-card-open", { slug: "project slug", kind: "video | dossier" }, "list"],
  ["survey-file-open", { slug: "project slug", kind: "dossier" }, "list"],
  ["gravity-group", { group: "capability ID" }, "map"],
  ["gravity-lead-open", { slug: "project slug" }, "map"],
];
const PROJECTS_MAP_SELECTOR = "#catalog-view-map";
const PROJECTS_MAP_CACHE_KEY = "interactive:/projects#map";
const PROJECT_CONTROL_BY_EVENT = {
  "catalog-search": "projects.search",
  "catalog-filter": "projects.group-filter",
  "catalog-status": "projects.status-filter",
  "lead-card-open": "projects.flagship-card",
  "survey-file-open": "projects.archive-card",
  "gravity-group": "projects.gravity.group",
  "gravity-lead-open": "projects.gravity.lead",
};

function isObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function has(value, key) {
  return isObject(value) && Object.prototype.hasOwnProperty.call(value, key);
}

function decodeEntities(value) {
  const named = {
    amp: "&",
    apos: "'",
    gt: ">",
    hellip: "…",
    ldquo: "“",
    lsquo: "‘",
    lt: "<",
    mdash: "—",
    nbsp: " ",
    quot: '"',
    rdquo: "”",
    rsquo: "’",
  };
  return String(value)
    .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)))
    .replace(/&#x([0-9a-f]+);/gi, (_, code) =>
      String.fromCodePoint(Number.parseInt(code, 16)),
    )
    .replace(/&([a-z]+);/gi, (entity, name) => named[name] ?? entity);
}

export function normalizeContentType(value) {
  return String(value ?? "").split(";", 1)[0].trim().toLowerCase();
}

export function normalizeGeneratedImageUrl(value) {
  try {
    const url = new URL(value);
    if (/^\/projects\/[^/]+\/opengraph-image$/.test(url.pathname)) {
      return `${url.origin}${url.pathname}${url.search ? "?<generated>" : ""}${url.hash}`;
    }
    return value;
  } catch {
    return value;
  }
}

/** Parse attributes in any order. Attribute names are lower-cased. */
export function parseAttributes(tag) {
  const result = {};
  for (const match of String(tag).matchAll(
    /([^\s=/>]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g,
  )) {
    const key = match[1].toLowerCase();
    if (key.startsWith("<")) continue;
    result[key] = decodeEntities(match[2] ?? match[3] ?? match[4] ?? "");
  }
  return result;
}

function parseJsonLdTypes(html) {
  const types = [];
  for (const match of html.matchAll(
    /<script\b([^>]*)>([\s\S]*?)<\/script>/gi,
  )) {
    const attributes = parseAttributes(match[1]);
    if (attributes.type !== "application/ld+json") continue;
    try {
      const data = JSON.parse(match[2]);
      const entries = Array.isArray(data) ? data : [data];
      for (const entry of entries) {
        if (typeof entry?.["@type"] === "string") types.push(entry["@type"]);
      }
    } catch {
      // Invalid JSON-LD cannot satisfy an expected @type; the comparison fails.
    }
  }
  return [...new Set(types)].sort();
}

export function parseHtmlContract(html) {
  const metadata = {
    title: null,
    description: null,
    robots: null,
    googlebot: null,
    canonical: null,
    openGraph: {},
    twitter: {},
    jsonLdTypes: [],
  };
  const title = html.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i)?.[1];
  if (title !== undefined) metadata.title = decodeEntities(title.trim());

  for (const match of html.matchAll(/<meta\b([^>]*)>/gi)) {
    const attributes = parseAttributes(match[1]);
    const value = attributes.content ?? "";
    if (attributes.name === "description") metadata.description = value;
    else if (attributes.name === "robots") metadata.robots = value;
    else if (attributes.name === "googlebot") metadata.googlebot = value;
    else if (attributes.property?.startsWith("og:")) {
      metadata.openGraph[attributes.property] =
        attributes.property === "og:image"
          ? normalizeGeneratedImageUrl(value)
          : value;
    } else if (attributes.name?.startsWith("twitter:")) {
      metadata.twitter[attributes.name] =
        attributes.name === "twitter:image"
          ? normalizeGeneratedImageUrl(value)
          : value;
    }
  }

  for (const match of html.matchAll(/<link\b([^>]*)>/gi)) {
    const attributes = parseAttributes(match[1]);
    if (attributes.rel?.split(/\s+/).includes("canonical")) {
      metadata.canonical = attributes.href ?? null;
    }
  }
  metadata.jsonLdTypes = parseJsonLdTypes(html);

  const anchors = [
    ...new Set(
      [...html.matchAll(/\sid=(["'])(.*?)\1/gi)]
        .map((match) => decodeEntities(match[2]))
        .filter(isStableAnchor),
    ),
  ].sort();
  return { metadata, anchors };
}

function isStableAnchor(id) {
  return (
    Boolean(id) &&
    !id.startsWith("_R_") &&
    !id.startsWith("B:") &&
    !id.startsWith("S:") &&
    !id.startsWith("«R") &&
    !id.startsWith(":R:")
  );
}

export function htmlToText(html) {
  return decodeEntities(
    String(html)
      .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, " ")
      .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, " ")
      .replace(/<[^>]+>/g, " "),
  )
    .replace(/\s+/g, " ")
    .trim();
}

function valueAtPath(value, path) {
  let current = value;
  for (const part of path.split(".")) {
    if (current === null || typeof current !== "object" || !(part in current)) {
      return { exists: false, value: undefined };
    }
    current = current[part];
  }
  return { exists: true, value: current };
}

function checkBody(route, bytes) {
  const errors = [];
  const body = route.body;
  if (!isObject(body)) return errors;
  const label = `route ${route.path}`;
  const text = bytes.toString("utf8");
  const searchable =
    route.kind === "html" || route.kind === "not-found" ? htmlToText(text) : text;

  if (typeof body.startsWith === "string" && !text.startsWith(body.startsWith)) {
    errors.push(`${label}: body does not start with ${JSON.stringify(body.startsWith)}`);
  }
  if (Array.isArray(body.contains)) {
    for (const expected of body.contains) {
      if (typeof expected !== "string" || !searchable.includes(expected)) {
        errors.push(`${label}: body is missing ${JSON.stringify(expected)}`);
      }
    }
  }
  if (body.minBytes !== undefined && bytes.length < body.minBytes) {
    errors.push(
      `${label}: body has ${bytes.length} bytes, expected at least ${body.minBytes}`,
    );
  }
  if (body.binarySignature) {
    const signatures = {
      png: [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a],
      pdf: [...Buffer.from("%PDF-", "ascii")],
      ico: [0x00, 0x00, 0x01, 0x00],
    };
    const signature = signatures[body.binarySignature];
    if (!signature) {
      errors.push(`${label}: unknown binary signature ${body.binarySignature}`);
    } else if (
      bytes.length < signature.length ||
      !signature.every((byte, index) => bytes[index] === byte)
    ) {
      errors.push(`${label}: body is not a valid ${body.binarySignature} payload`);
    }
  }
  if (
    body.jsonRequired !== undefined ||
    body.jsonValues !== undefined ||
    body.jsonArrays !== undefined ||
    body.jsonMinKeys !== undefined
  ) {
    let json;
    try {
      json = JSON.parse(text);
    } catch {
      errors.push(`${label}: body is not valid JSON`);
      return errors;
    }
    if (Array.isArray(body.jsonRequired)) {
      for (const path of body.jsonRequired) {
        if (!valueAtPath(json, path).exists) {
          errors.push(`${label}: JSON is missing ${path}`);
        }
      }
    }
    if (isObject(body.jsonValues)) {
      for (const [path, expected] of Object.entries(body.jsonValues)) {
        const actual = valueAtPath(json, path);
        if (!actual.exists || !isDeepStrictEqual(actual.value, expected)) {
          errors.push(
            `${label}: JSON ${path} is ${JSON.stringify(actual.value)}, expected ${JSON.stringify(expected)}`,
          );
        }
      }
    }
    if (isObject(body.jsonArrays)) {
      for (const [path, expectedLength] of Object.entries(body.jsonArrays)) {
        const actual = valueAtPath(json, path);
        if (!actual.exists || !Array.isArray(actual.value)) {
          errors.push(`${label}: JSON ${path} is not an array`);
        } else if (
          expectedLength !== null &&
          actual.value.length !== expectedLength
        ) {
          errors.push(
            `${label}: JSON ${path} has ${actual.value.length} entries, expected ${expectedLength}`,
          );
        }
      }
    }
    if (
      body.jsonMinKeys !== undefined &&
      (!isObject(json) || Object.keys(json).length < body.jsonMinKeys)
    ) {
      errors.push(
        `${label}: JSON has fewer than ${body.jsonMinKeys} top-level keys`,
      );
    }
  }
  return errors;
}

function checkMetadata(route, actual) {
  const expected = route.metadata;
  if (!isObject(expected)) return [];
  const errors = [];
  const label = `route ${route.path}`;
  for (const key of ["title", "description", "robots", "googlebot", "canonical"]) {
    if (has(expected, key) && !isDeepStrictEqual(actual[key], expected[key])) {
      errors.push(
        `${label}: metadata ${key} is ${JSON.stringify(actual[key])}, expected ${JSON.stringify(expected[key])}`,
      );
    }
  }
  for (const key of ["openGraph", "twitter", "jsonLdTypes"]) {
    if (has(expected, key) && !isDeepStrictEqual(actual[key], expected[key])) {
      errors.push(
        `${label}: metadata ${key} differs: ${JSON.stringify(actual[key])}`,
      );
    }
  }
  return errors;
}

function isConditionMap(value) {
  return (
    isObject(value) &&
    Object.values(value).every(
      (entry) =>
        entry === null ||
        typeof entry === "string" ||
        typeof entry === "number" ||
        typeof entry === "boolean",
    )
  );
}

function conditionsMatch(expected, actual) {
  if (!isConditionMap(expected)) return false;
  return Object.entries(expected).every(
    ([key, value]) => actual?.[key] === value,
  );
}

/**
 * Resolve how an inventory anchor should behave for one route.
 *
 * Unconditional anchors remain required. A matching conditional rule can make
 * an anchor required, absent, or ignored when neither condition matches.
 */
export function resolveAnchorExpectation(anchor, conditions, rules = []) {
  const ruleList = Array.isArray(rules) ? rules : [];
  for (const rule of ruleList) {
    if (!isObject(rule)) continue;
    let matches = false;
    try {
      matches = new RegExp(rule.anchorPattern).test(anchor);
    } catch {
      matches = false;
    }
    if (!matches) continue;
    if (conditionsMatch(rule.presentWhen, conditions)) {
      return { status: "required", rule };
    }
    if (conditionsMatch(rule.absentWhen, conditions)) {
      return { status: "absent", rule };
    }
    return { status: "ignored", rule };
  }
  return { status: "required", rule: null };
}

function checkRouteAnchors(route, actualAnchors, conditionalAnchorRules) {
  const errors = [];
  for (const anchor of route.anchors ?? []) {
    const { status, rule } = resolveAnchorExpectation(
      anchor,
      route.conditions,
      conditionalAnchorRules,
    );
    const present = actualAnchors.includes(anchor);
    if (status === "required" && !present) {
      errors.push(
        rule
          ? `route ${route.path}: conditional anchor #${anchor} is missing (rule ${rule.id})`
          : `route ${route.path}: required anchor #${anchor} is missing`,
      );
    } else if (status === "absent" && present) {
      errors.push(
        `route ${route.path}: conditional anchor #${anchor} must be absent (rule ${rule.id})`,
      );
    }
  }
  return errors;
}

export function validateRouteFixture(fixture) {
  const errors = [];
  if (!isObject(fixture)) return ["route fixture must be an object"];
  if (!Array.isArray(fixture.routes) || fixture.routes.length === 0) {
    errors.push("route fixture must contain a non-empty routes array");
    return errors;
  }
  const ids = new Set();
  const paths = new Set();
  for (const [index, route] of fixture.routes.entries()) {
    if (!isObject(route)) {
      errors.push(`routes[${index}] must be an object`);
      continue;
    }
    if (typeof route.id !== "string" || !route.id) {
      errors.push(`routes[${index}] is missing id`);
    } else if (ids.has(route.id)) {
      errors.push(`duplicate route id: ${route.id}`);
    } else {
      ids.add(route.id);
    }
    if (typeof route.path !== "string" || !route.path.startsWith("/")) {
      errors.push(`route ${route.id ?? index}: path must start with /`);
    } else if (paths.has(route.path)) {
      errors.push(`duplicate route path: ${route.path}`);
    } else {
      paths.add(route.path);
    }
    if (!Number.isInteger(route.status) || route.status < 100 || route.status > 599) {
      errors.push(`route ${route.id ?? index}: invalid status`);
    }
    if (typeof route.contentType !== "string" || !route.contentType) {
      errors.push(`route ${route.id ?? index}: missing contentType`);
    }
    if (route.anchors !== undefined && !Array.isArray(route.anchors)) {
      errors.push(`route ${route.id ?? index}: anchors must be an array`);
    }
    if (route.conditions !== undefined && !isConditionMap(route.conditions)) {
      errors.push(`route ${route.id ?? index}: conditions must be a flat object`);
    }
  }
  if (fixture.redirects !== undefined && !Array.isArray(fixture.redirects)) {
    errors.push("redirects must be an array");
  }
  if (fixture.anchorContracts !== undefined && !Array.isArray(fixture.anchorContracts)) {
    errors.push("anchorContracts must be an array");
  }
  if (fixture.conditionalAnchorRules !== undefined) {
    if (!Array.isArray(fixture.conditionalAnchorRules)) {
      errors.push("conditionalAnchorRules must be an array");
    } else {
      for (const [index, rule] of fixture.conditionalAnchorRules.entries()) {
        const label = rule?.id ?? index;
        if (!isObject(rule)) {
          errors.push(`conditionalAnchorRules[${index}] must be an object`);
          continue;
        }
        if (typeof rule.id !== "string" || !rule.id) {
          errors.push(`conditionalAnchorRules[${index}] is missing id`);
        }
        if (typeof rule.anchorPattern !== "string" || !rule.anchorPattern) {
          errors.push(`conditional anchor rule ${label}: anchorPattern is required`);
        } else {
          try {
            new RegExp(rule.anchorPattern);
          } catch {
            errors.push(`conditional anchor rule ${label}: invalid anchorPattern`);
          }
        }
        if (rule.presentWhen !== undefined && !isConditionMap(rule.presentWhen)) {
          errors.push(`conditional anchor rule ${label}: presentWhen must be a flat object`);
        }
        if (rule.absentWhen !== undefined && !isConditionMap(rule.absentWhen)) {
          errors.push(`conditional anchor rule ${label}: absentWhen must be a flat object`);
        }
        if (rule.presentWhen === undefined && rule.absentWhen === undefined) {
          errors.push(
            `conditional anchor rule ${label}: presentWhen or absentWhen is required`,
          );
        }
      }
    }
  }
  if (!isObject(fixture.sitemap) || !Array.isArray(fixture.sitemap.urls)) {
    errors.push("sitemap must contain a urls array");
  } else if (typeof fixture.sitemap.path !== "string") {
    errors.push("sitemap must contain its route path");
  }
  return errors;
}

async function request(context, path, kind = "get") {
  const key = `${kind}:${path}`;
  if (context.cache.has(key)) return context.cache.get(key);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), context.timeoutMs);
  try {
    const response = await context.fetchImpl(new URL(path, context.base), {
      redirect: "manual",
      signal: controller.signal,
      headers: { "user-agent": "portfolio-route-contract/1.0" },
    });
    const bytes = Buffer.from(await response.arrayBuffer());
    const result = {
      status: response.status,
      contentType: normalizeContentType(response.headers.get("content-type")),
      location: response.headers.get("location"),
      bytes,
      text: bytes.toString("utf8"),
    };
    context.cache.set(key, result);
    return result;
  } finally {
    clearTimeout(timer);
  }
}

export async function checkRouteContract({
  base = DEFAULT_BASE,
  fixture,
  fetchImpl = globalThis.fetch,
  timeoutMs = 10_000,
  cache = new Map(),
  interactive = true,
  renderMap = null,
} = {}) {
  if (typeof fetchImpl !== "function") throw new Error("A fetch implementation is required");
  const errors = validateRouteFixture(fixture);
  const counts = {
    routes: 0,
    metadataRoutes: 0,
    redirects: 0,
    anchorContracts: 0,
    sitemapUrls: 0,
    mapViews: 0,
  };
  if (!Array.isArray(fixture?.routes) || fixture.routes.length === 0) {
    return { ok: false, errors, counts };
  }
  const context = { base, fetchImpl, timeoutMs, cache };
  const routesByPath = new Map();
  for (const route of fixture.routes) {
    if (!routesByPath.has(route.path)) routesByPath.set(route.path, route);
  }

  for (const route of fixture.routes) {
    if (!route?.path || !route.path.startsWith("/")) continue;
    counts.routes += 1;
    let response;
    try {
      response = await request(context, route.path);
    } catch (error) {
      errors.push(`route ${route.path}: request failed: ${error.message}`);
      continue;
    }
    if (response.status !== route.status) {
      errors.push(
        `route ${route.path}: status is ${response.status}, expected ${route.status}`,
      );
    }
    if (response.contentType !== normalizeContentType(route.contentType)) {
      errors.push(
        `route ${route.path}: content type is ${JSON.stringify(response.contentType)}, expected ${JSON.stringify(normalizeContentType(route.contentType))}`,
      );
    }
    errors.push(...checkBody(route, response.bytes));
    if (route.metadata !== undefined) {
      counts.metadataRoutes += 1;
      const actual = parseHtmlContract(response.text);
      errors.push(...checkMetadata(route, actual.metadata));
      errors.push(
        ...checkRouteAnchors(
          route,
          actual.anchors,
          fixture.conditionalAnchorRules,
        ),
      );
    } else if (Array.isArray(route.anchors)) {
      const actual = parseHtmlContract(response.text);
      errors.push(
        ...checkRouteAnchors(
          route,
          actual.anchors,
          fixture.conditionalAnchorRules,
        ),
      );
    }
  }

  const redirectIds = new Set();
  const redirectSources = new Set();
  for (const [index, redirect] of (fixture.redirects ?? []).entries()) {
    if (!isObject(redirect)) {
      errors.push(`redirects[${index}] must be an object`);
      continue;
    }
    counts.redirects += 1;
    if (!redirect.id || redirectIds.has(redirect.id)) {
      errors.push(`duplicate or missing redirect id: ${redirect.id ?? index}`);
    }
    redirectIds.add(redirect.id);
    if (!redirect.source?.startsWith("/") || redirectSources.has(redirect.source)) {
      errors.push(`duplicate or invalid redirect source: ${redirect.source ?? index}`);
    }
    redirectSources.add(redirect.source);
    if (typeof redirect.destination !== "string" || !redirect.destination) {
      errors.push(`redirect ${redirect.source}: destination is required`);
      continue;
    }
    let response;
    try {
      response = await request(context, redirect.source, "redirect");
    } catch (error) {
      errors.push(`redirect ${redirect.source}: request failed: ${error.message}`);
      continue;
    }
    if (response.status !== redirect.status) {
      errors.push(
        `redirect ${redirect.source}: status is ${response.status}, expected ${redirect.status}`,
      );
    }
    if (response.location !== redirect.destination) {
      errors.push(
        `redirect ${redirect.source}: location is ${JSON.stringify(response.location)}, expected ${JSON.stringify(redirect.destination)}`,
      );
    }
  }

  const anchorIds = new Set();
  for (const [index, anchor] of (fixture.anchorContracts ?? []).entries()) {
    if (!isObject(anchor) || !anchor.path || !anchor.id) {
      errors.push(`anchorContracts[${index}] must contain path and id`);
      continue;
    }
    counts.anchorContracts += 1;
    const key = `${anchor.path}#${anchor.id}`;
    if (anchorIds.has(key)) errors.push(`duplicate anchor contract: ${key}`);
    anchorIds.add(key);
    const route = routesByPath.get(anchor.path);
    if (!route) {
      errors.push(`anchor ${key}: route ${anchor.path} is absent from route inventory`);
      continue;
    }
    if (Array.isArray(route.anchors) && !route.anchors.includes(anchor.id)) {
      errors.push(`anchor ${key}: anchor is absent from the route inventory entry`);
    }
    const expectation = resolveAnchorExpectation(
      anchor.id,
      route.conditions,
      fixture.conditionalAnchorRules,
    );
    if (expectation.status === "ignored") continue;
    let response;
    try {
      response = await request(context, anchor.path);
    } catch (error) {
      errors.push(`anchor ${key}: request failed: ${error.message}`);
      continue;
    }
    const actual = parseHtmlContract(response.text);
    const present = actual.anchors.includes(anchor.id);
    if (expectation.status === "absent" && present) {
      errors.push(
        `anchor ${key}: target must be absent under the route conditions (rule ${expectation.rule.id})`,
      );
    } else if (expectation.status === "required" && !present) {
      errors.push(`anchor ${key}: target is missing from the rendered route`);
    }
  }

  if (isObject(fixture.sitemap)) {
    const sitemapPath = fixture.sitemap.path;
    if (!routesByPath.has(sitemapPath)) {
      errors.push(`sitemap: route ${sitemapPath} is absent from route inventory`);
    }
    let response;
    try {
      response = await request(context, sitemapPath);
    } catch (error) {
      errors.push(`sitemap: request failed: ${error.message}`);
      return { ok: false, errors, counts };
    }
    const actualUrls = [
      ...response.text.matchAll(/<loc\b[^>]*>([\s\S]*?)<\/loc>/gi),
    ].map((match) => decodeEntities(match[1].trim()));
    const expectedUrls = fixture.sitemap.urls;
    counts.sitemapUrls = expectedUrls.length;
    if (!isDeepStrictEqual([...actualUrls].sort(), [...expectedUrls].sort())) {
      const missing = expectedUrls.filter((url) => !actualUrls.includes(url));
      const extra = actualUrls.filter((url) => !expectedUrls.includes(url));
      errors.push(
        `sitemap: URL set differs (missing: ${JSON.stringify(missing)}, extra: ${JSON.stringify(extra)})`,
      );
    }
  }

  const mapAnchorRoutes = fixture.routes
    .map((route) => ({
      route,
      anchors: mapOnlyAnchors(route, fixture.conditionalAnchorRules),
    }))
    .filter((entry) => entry.anchors.length > 0);
  if (mapAnchorRoutes.length > 0) {
    const map = await resolveProjectsMap(context, { interactive, renderMap });
    counts.mapViews = mapAnchorRoutes.length;
    if (map.error) {
      for (const { route } of mapAnchorRoutes) {
        errors.push(`route ${route.path} map view: ${map.error}`);
      }
    } else {
      const anchors = renderedAnchorCounts(map.html);
      for (const { route, anchors: expectedAnchors } of mapAnchorRoutes) {
        for (const anchor of expectedAnchors) {
          const count = anchors.get(anchor) ?? 0;
          if (count !== 1) {
            errors.push(
              `route ${route.path} map view: anchor #${anchor} appears ${count} times, expected 1`,
            );
          }
        }
      }
    }
  }

  return { ok: errors.length === 0, errors, counts };
}

function validateControl(control, index, knownEvents) {
  const errors = [];
  const label = `control ${control?.id ?? index}`;
  if (!isObject(control)) return [`${label}: must be an object`];
  if (typeof control.id !== "string" || !control.id) errors.push(`${label}: missing id`);
  if (!isObject(control.baseline)) {
    errors.push(`${label}: baseline must be an object`);
    return errors;
  }
  const baseline = control.baseline;
  if (typeof baseline.event !== "string" || !baseline.event) {
    errors.push(`${label}: baseline event is required`);
  }
  if (!isObject(baseline.properties)) {
    errors.push(`${label}: baseline properties must be an object`);
  }
  if (typeof baseline.destination !== "string" || !baseline.destination) {
    errors.push(`${label}: baseline destination is required`);
  }
  const migration = control.migration;
  if (!isObject(migration)) {
    errors.push(`${label}: migration must be an object`);
    return errors;
  }
  const status = migration.status;
  if (!["survives", "renamed", "retired", "retained-unreachable"].includes(status)) {
    errors.push(`${label}: unknown migration status ${JSON.stringify(status)}`);
    return errors;
  }
  if (status === "survives" || status === "retained-unreachable") {
    if (migration.event !== baseline.event) {
      errors.push(
        `${label}: ${status} must keep event ${baseline.event}, got ${JSON.stringify(migration.event)}`,
      );
    }
    if (!isDeepStrictEqual(migration.properties, baseline.properties)) {
      errors.push(`${label}: ${status} must keep the baseline payload`);
    }
  }
  if (status === "renamed") {
    if (!Array.isArray(migration.successors) || migration.successors.length === 0) {
      errors.push(`${label}: renamed control needs at least one successor`);
    } else {
      const successorEvents = new Set();
      for (const successor of migration.successors) {
        if (!isObject(successor) || typeof successor.event !== "string") {
          errors.push(`${label}: each successor needs an event`);
          continue;
        }
        if (successorEvents.has(successor.event)) {
          errors.push(`${label}: duplicate successor ${successor.event}`);
        }
        successorEvents.add(successor.event);
        if (!knownEvents.has(successor.event)) {
          errors.push(`${label}: successor ${successor.event} is not declared`);
        }
        if (!isObject(successor.properties)) {
          errors.push(`${label}: successor ${successor.event} needs properties`);
        }
        if (typeof successor.destination !== "string" || !successor.destination) {
          errors.push(`${label}: successor ${successor.event} needs a destination`);
        }
      }
    }
  }
  if (status === "retired" && migration.approvedRemoval !== true) {
    errors.push(`${label}: retirement requires approvedRemoval: true`);
  }
  return errors;
}

export function validateAnalyticsMigration(fixture) {
  const errors = [];
  if (!isObject(fixture)) {
    return { ok: false, errors: ["analytics fixture must be an object"], counts: {} };
  }
  if (!Array.isArray(fixture.controls) || fixture.controls.length === 0) {
    errors.push("analytics fixture must contain controls");
  }
  if (!Array.isArray(fixture.newEvents)) errors.push("newEvents must be an array");
  if (!Array.isArray(fixture.retiredControls)) {
    errors.push("retiredControls must be an array");
  }

  const groups = Array.isArray(fixture.capabilityGroups)
    ? fixture.capabilityGroups
    : [];
  const groupIds = new Set();
  for (const group of groups) {
    if (!isObject(group) || typeof group.id !== "string") {
      errors.push("each capabilityGroups entry needs an id");
      continue;
    }
    if (groupIds.has(group.id)) errors.push(`duplicate capability group: ${group.id}`);
    groupIds.add(group.id);
    if (group.navigatorDestination !== `/projects?group=${group.id}`) {
      errors.push(
        `group ${group.id}: navigator destination must be /projects?group=${group.id}`,
      );
    }
  }
  for (const id of REQUIRED_GROUPS) {
    if (!groupIds.has(id)) errors.push(`missing navigator destination for group ${id}`);
  }

  const newEvents = new Map();
  for (const entry of fixture.newEvents ?? []) {
    if (!isObject(entry) || typeof entry.event !== "string" || !entry.event) {
      errors.push("each newEvents entry needs an event");
      continue;
    }
    if (newEvents.has(entry.event)) errors.push(`duplicate new event: ${entry.event}`);
    newEvents.set(entry.event, entry);
    if (!isObject(entry.properties)) {
      errors.push(`new event ${entry.event}: properties must be an object`);
    }
    if (typeof entry.destination !== "string" || !entry.destination) {
      errors.push(`new event ${entry.event}: destination is required`);
    }
  }
  for (const event of REQUIRED_NEW_EVENTS) {
    if (!newEvents.has(event)) errors.push(`missing new event ${event}`);
  }
  const groupSelect = newEvents.get("group-select");
  if (groupSelect) {
    if (groupSelect.kind !== "group") errors.push("group-select must have kind=group");
    if (groupSelect.destination !== "/projects?group={group}") {
      errors.push("group-select must preserve /projects?group={group}");
    }
    if (!has(groupSelect.properties, "group")) {
      errors.push("group-select must carry group");
    }
  }
  for (const [event, kind] of [
    ["moon-open", "moon"],
    ["preview-open", "preview"],
  ]) {
    const entry = newEvents.get(event);
    if (!entry) continue;
    if (entry.kind !== kind) errors.push(`${event} must have kind=${kind}`);
    if (!has(entry.properties, "slug") || !has(entry.properties, "group")) {
      errors.push(`${event} must carry slug and group`);
    }
  }
  if (newEvents.get("moon-open")?.destination !== "/projects/{slug}") {
    errors.push("moon-open must open /projects/{slug}");
  }

  const controls = Array.isArray(fixture.controls) ? fixture.controls : [];
  const controlIds = new Set();
  const knownEvents = new Set([
    ...newEvents.keys(),
    ...controls.map((control) => control?.baseline?.event).filter(Boolean),
  ]);
  for (const [index, control] of controls.entries()) {
    if (!isObject(control) || typeof control.id !== "string") {
      errors.push(`control at index ${index} needs an id`);
      continue;
    }
    if (controlIds.has(control.id)) errors.push(`duplicate control id: ${control.id}`);
    controlIds.add(control.id);
    errors.push(...validateControl(control, index, knownEvents));
  }
  const controlsById = new Map(controls.map((control) => [control.id, control]));

  const homeGroup = controlsById.get("home.gravity.group");
  if (!homeGroup || homeGroup.baseline?.event !== "gravity-group") {
    errors.push("home.gravity.group must explicitly preserve gravity-group");
  } else {
    const successor = homeGroup.migration?.successors?.find(
      (entry) => entry.event === "group-select",
    );
    if (!successor) errors.push("home.gravity.group needs successor group-select");
    else {
      if (successor.destination !== "/projects?group={group}") {
        errors.push("home.gravity.group successor must open /projects?group={group}");
      }
      if (!has(successor.properties, "group")) {
        errors.push("home.gravity.group successor must carry group");
      }
    }
  }

  const homeLead = controlsById.get("home.gravity.lead");
  if (!homeLead || homeLead.baseline?.event !== "gravity-lead-open") {
    errors.push("home.gravity.lead must explicitly preserve gravity-lead-open");
  } else {
    for (const event of ["moon-open", "preview-open"]) {
      const successor = homeLead.migration?.successors?.find(
        (entry) => entry.event === event,
      );
      if (!successor) errors.push(`home.gravity.lead needs successor ${event}`);
      else if (!has(successor.properties, "slug") || !has(successor.properties, "group")) {
        errors.push(`home.gravity.lead successor ${event} must carry slug and group`);
      }
    }
  }

  const protocol = fixture.preservedProjectsProtocol;
  if (!isObject(protocol) || protocol.surface !== "/projects" || protocol.unchanged !== true) {
    errors.push("preservedProjectsProtocol must mark /projects unchanged");
  }
  const protocolEvents = Array.isArray(protocol?.events) ? protocol.events : [];
  const protocolByName = new Map();
  for (const entry of protocolEvents) {
    if (!isObject(entry) || typeof entry.event !== "string") {
      errors.push("preservedProjectsProtocol contains an invalid event");
      continue;
    }
    if (entry.view !== undefined && !["list", "map"].includes(entry.view)) {
      errors.push(
        `/projects protocol ${entry.event}: view must be list or map, got ${JSON.stringify(entry.view)}`,
      );
    }
    if (protocolByName.has(entry.event)) {
      errors.push(`duplicate /projects protocol event: ${entry.event}`);
    }
    protocolByName.set(entry.event, entry);
  }
  if (protocolEvents.length !== PROJECT_PROTOCOL.length) {
    errors.push(
      `/projects protocol must contain exactly ${PROJECT_PROTOCOL.length} events`,
    );
  }
  for (const [event, properties, view] of PROJECT_PROTOCOL) {
    const entry = protocolByName.get(event);
    if (!entry) {
      errors.push(`/projects protocol is missing ${event}`);
      continue;
    }
    if (!isDeepStrictEqual(entry.properties, properties)) {
      errors.push(
        `/projects protocol ${event} payload is ${JSON.stringify(entry.properties)}, expected ${JSON.stringify(properties)}`,
      );
    }
    if ((entry.view ?? "list") !== view) {
      errors.push(
        `/projects protocol ${event}: view is ${JSON.stringify(entry.view ?? "list")}, expected ${JSON.stringify(view)}`,
      );
    }
    const controlId = PROJECT_CONTROL_BY_EVENT[event];
    const control = controlsById.get(controlId);
    if (!control) {
      errors.push(`/projects protocol ${event}: control ${controlId} is missing`);
      continue;
    }
    if (control.baseline?.event !== event || control.migration?.event !== event) {
      errors.push(`/projects protocol ${event}: ${controlId} may not be renamed`);
    }
    if (control.migration?.status !== "survives") {
      errors.push(`/projects protocol ${event}: ${controlId} must survive unchanged`);
    }
  }

  const retired = Array.isArray(fixture.retiredControls)
    ? fixture.retiredControls
    : [];
  const retiredIds = new Set();
  const retiredEvents = new Set();
  for (const [index, entry] of retired.entries()) {
    if (!isObject(entry) || typeof entry.id !== "string") {
      errors.push(`retiredControls[${index}] needs an id`);
      continue;
    }
    if (retiredIds.has(entry.id)) errors.push(`duplicate retired control id: ${entry.id}`);
    retiredIds.add(entry.id);
    if (typeof entry.event !== "string" || !entry.event) {
      errors.push(`retired control ${entry.id}: event is required`);
    }
    if (retiredEvents.has(entry.event)) {
      errors.push(`duplicate retired event: ${entry.event}`);
    }
    retiredEvents.add(entry.event);
    if (entry.approvedRemoval !== true) {
      errors.push(`retired control ${entry.id}: explicit approvedRemoval is required`);
    }
    if (typeof entry.note !== "string" || !entry.note) {
      errors.push(`retired control ${entry.id}: removal reason is required`);
    }
    if (entry.replacement !== null && entry.replacement !== undefined) {
      if (typeof entry.replacement !== "string" || !knownEvents.has(entry.replacement)) {
        errors.push(`retired control ${entry.id}: replacement is not a known event`);
      }
    }
  }

  return {
    ok: errors.length === 0,
    errors,
    counts: {
      controls: controls.length,
      newEvents: newEvents.size,
      retiredControls: retired.length,
      capabilityGroups: groups.length,
      projectsProtocolEvents: protocolEvents.length,
    },
  };
}

export function renderedEventAttributes(html) {
  const events = new Map();
  for (const match of String(html).matchAll(/<[A-Za-z][^>]*>/g)) {
    const attributes = parseAttributes(match[0]);
    const event = attributes["data-umami-event"];
    if (!event) continue;
    if (!events.has(event)) events.set(event, []);
    events.get(event).push(attributes);
  }
  return events;
}

function propertyNames(attributes) {
  return Object.keys(attributes)
    .filter((key) => key.startsWith("data-umami-event-"))
    .map((key) => key.slice("data-umami-event-".length))
    .sort();
}

export function renderedEventProperties(html) {
  const events = new Map();
  for (const [event, entries] of renderedEventAttributes(html)) {
    events.set(event, entries.map(propertyNames));
  }
  return events;
}

function renderedAnchorCounts(html) {
  const anchors = new Map();
  for (const match of String(html).matchAll(/\sid=(["'])(.*?)\1/gi)) {
    const id = decodeEntities(match[2]);
    anchors.set(id, (anchors.get(id) ?? 0) + 1);
  }
  return anchors;
}

function normalizeMapRender(result) {
  if (typeof result === "string") return { html: result, visibleEvents: null };
  if (isObject(result) && typeof result.html === "string") {
    return {
      html: result.html,
      visibleEvents: Array.isArray(result.visibleEvents)
        ? result.visibleEvents.filter(isObject)
        : null,
    };
  }
  throw new Error("map renderer must return HTML or { html, visibleEvents }");
}

/**
 * Render the client-only registry map in Chromium. External requests are
 * blocked so the check depends only on the fixture server.
 */
export async function renderProjectsMap({
  base = DEFAULT_BASE,
  timeoutMs = 10_000,
  selector = PROJECTS_MAP_SELECTOR,
} = {}) {
  const { chromium } = await import("@playwright/test");
  const browser = await chromium.launch({ headless: true });
  try {
    const context = await browser.newContext({
      baseURL: base,
      viewport: { width: 1280, height: 900 },
      reducedMotion: "reduce",
    });
    const page = await context.newPage();
    const origin = new URL(base).origin;
    await page.route("**/*", (route) => {
      const url = route.request().url();
      if (url.startsWith("data:") || url.startsWith("blob:")) {
        return route.continue();
      }
      try {
        if (new URL(url).origin === origin) return route.continue();
      } catch {
        // Non-HTTP requests cannot be needed by the fixture page.
      }
      return route.abort();
    });
    await page.goto(new URL("/projects", base).href, {
      waitUntil: "domcontentloaded",
      timeout: timeoutMs,
    });
    const mapButton = page.locator(selector);
    await mapButton.waitFor({ state: "visible", timeout: timeoutMs });
    await page
      .waitForLoadState("networkidle", { timeout: timeoutMs })
      .catch(() => {});

    const activateMap = async () => {
      await mapButton.click();
      return page
        .waitForFunction(
          (target) =>
            document
              .querySelector(target)
              ?.getAttribute("aria-pressed") === "true",
          selector,
          { timeout: 1_500 },
        )
        .then(() => true)
        .catch(() => false);
    };
    if (!(await activateMap())) {
      await page.waitForTimeout(500);
      await activateMap();
    }
    await page
      .locator("#project-catalog figure")
      .first()
      .waitFor({ state: "visible", timeout: timeoutMs });
    const html = await page.content();
    const visibleEvents = await page.evaluate(() => {
      const root = document.querySelector("#project-catalog");
      if (!root) return [];
      const isVisible = (element) => {
        const style = window.getComputedStyle(element);
        return (
          style.display !== "none" &&
          style.visibility !== "hidden" &&
          element.getClientRects().length > 0
        );
      };
      return [...root.querySelectorAll("[data-umami-event]")]
        .filter(isVisible)
        .map((element) =>
          Object.fromEntries(
            [...element.attributes].map((attribute) => [
              attribute.name,
              attribute.value,
            ]),
          ),
        );
    });
    return { html, visibleEvents };
  } finally {
    await browser.close();
  }
}

async function resolveProjectsMap(
  context,
  { interactive = true, renderMap = null } = {},
) {
  if (context.cache.has(PROJECTS_MAP_CACHE_KEY)) {
    return context.cache.get(PROJECTS_MAP_CACHE_KEY);
  }
  let result;
  try {
    if (typeof renderMap === "function") {
      result = normalizeMapRender(
        await renderMap({ base: context.base, timeoutMs: context.timeoutMs }),
      );
    } else if (!interactive) {
      throw new Error("interactive map verification is disabled");
    } else {
      result = normalizeMapRender(
        await renderProjectsMap({
          base: context.base,
          timeoutMs: context.timeoutMs,
        }),
      );
    }
  } catch (error) {
    result = { error: error.message };
  }
  context.cache.set(PROJECTS_MAP_CACHE_KEY, result);
  return result;
}

function mapOnlyAnchors(route, conditionalAnchorRules) {
  if (route.conditions?.view !== "list") return [];
  const mapConditions = { ...route.conditions, view: "map" };
  return (route.anchors ?? []).filter((anchor) => {
    const list = resolveAnchorExpectation(
      anchor,
      route.conditions,
      conditionalAnchorRules,
    );
    const map = resolveAnchorExpectation(
      anchor,
      mapConditions,
      conditionalAnchorRules,
    );
    return list.status === "absent" && map.status === "required";
  });
}

export async function checkRenderedProjectsAnalytics({
  base = DEFAULT_BASE,
  analyticsFixture,
  fetchImpl = globalThis.fetch,
  timeoutMs = 10_000,
  cache = new Map(),
  interactive = true,
  renderMap = null,
} = {}) {
  const errors = [];
  const context = { base, fetchImpl, timeoutMs, cache };
  let response;
  try {
    response = await request(context, "/projects");
  } catch (error) {
    return {
      ok: false,
      errors: [`rendered /projects analytics: request failed: ${error.message}`],
      counts: { events: 0 },
    };
  }
  if (response.status !== 200) {
    errors.push(`rendered /projects analytics: status is ${response.status}, expected 200`);
  }

  const listAttributes = renderedEventAttributes(response.text);
  const listProperties = new Map(
    [...listAttributes].map(([event, entries]) => [
      event,
      entries.map(propertyNames),
    ]),
  );
  const expectedEvents = analyticsFixture?.preservedProjectsProtocol?.events ?? [];
  const mapExpected = expectedEvents.filter((entry) => entry.view === "map");
  let mapProperties = null;
  let mapAttributes = null;

  if (mapExpected.length > 0) {
    const map = await resolveProjectsMap(context, { interactive, renderMap });
    if (map.error) {
      errors.push(`rendered /projects map: ${map.error}`);
    } else if (map.visibleEvents) {
      mapAttributes = new Map();
      for (const attributes of map.visibleEvents) {
        const event = attributes["data-umami-event"];
        if (!event) continue;
        if (!mapAttributes.has(event)) mapAttributes.set(event, []);
        mapAttributes.get(event).push(attributes);
      }
      mapProperties = new Map(
        [...mapAttributes].map(([event, entries]) => [
          event,
          entries.map(propertyNames),
        ]),
      );
    } else {
      mapAttributes = renderedEventAttributes(map.html);
      mapProperties = new Map(
        [...mapAttributes].map(([event, entries]) => [
          event,
          entries.map(propertyNames),
        ]),
      );
    }
  }

  for (const expected of expectedEvents) {
    const view = expected.view === "map" ? "map" : "list";
    const actual = view === "map" ? mapProperties : listProperties;
    const observed = actual?.get(expected.event);
    if (view === "map" && listProperties.has(expected.event)) {
      errors.push(
        `rendered /projects list: map-only event ${expected.event} must be absent`,
      );
    }
    if (!observed?.length) {
      errors.push(`rendered /projects ${view}: missing ${expected.event}`);
      continue;
    }
    const expectedProperties = Object.keys(expected.properties ?? {}).sort();
    for (const properties of observed) {
      if (!isDeepStrictEqual(properties, expectedProperties)) {
        errors.push(
          `rendered /projects ${view}: ${expected.event} properties are ${JSON.stringify(properties)}, expected ${JSON.stringify(expectedProperties)}`,
        );
      }
    }
  }

  if (mapAttributes) {
    const groupCounts = new Map();
    for (const attributes of mapAttributes.get("gravity-group") ?? []) {
      const group = attributes["data-umami-event-group"];
      groupCounts.set(group, (groupCounts.get(group) ?? 0) + 1);
      if (!REQUIRED_GROUPS.includes(group)) {
        errors.push(
          `rendered /projects map: gravity-group has unknown group ${JSON.stringify(group)}`,
        );
      }
    }
    for (const group of REQUIRED_GROUPS) {
      if (groupCounts.get(group) !== 1) {
        errors.push(
          `rendered /projects map: gravity-group ${group} appears ${groupCounts.get(group) ?? 0} times, expected 1`,
        );
      }
    }
    for (const attributes of mapAttributes.get("gravity-lead-open") ?? []) {
      if (!attributes["data-umami-event-slug"]) {
        errors.push("rendered /projects map: gravity-lead-open is missing slug value");
      }
    }
  }

  return {
    ok: errors.length === 0,
    errors,
    counts: {
      events: expectedEvents.length,
      listEvents: expectedEvents.length - mapExpected.length,
      mapEvents: mapExpected.length,
      mapViewChecked: Boolean(mapProperties),
    },
  };
}

export async function checkAll({
  base = DEFAULT_BASE,
  routeFixture,
  analyticsFixture,
  fetchImpl = globalThis.fetch,
  verifyRenderedAnalytics = true,
  interactive = true,
  renderMap = null,
} = {}) {
  const cache = new Map();
  const routes = await checkRouteContract({
    base,
    fixture: routeFixture,
    fetchImpl,
    cache,
    interactive,
    renderMap,
  });
  const analytics = validateAnalyticsMigration(analyticsFixture);
  const hasProjects = routeFixture?.routes?.some((route) => route.path === "/projects");
  const renderedAnalytics =
    verifyRenderedAnalytics && hasProjects
      ? await checkRenderedProjectsAnalytics({
          base,
          analyticsFixture,
          fetchImpl,
          cache,
          interactive,
          renderMap,
        })
      : { ok: true, errors: [], counts: { events: 0 }, skipped: true };
  return {
    ok: routes.ok && analytics.ok && renderedAnalytics.ok,
    routes,
    analytics,
    renderedAnalytics,
  };
}

export function parseArgs(argv) {
  const options = {
    base: DEFAULT_BASE,
    routeFixture: DEFAULT_ROUTE_FIXTURE,
    analyticsFixture: DEFAULT_ANALYTICS_FIXTURE,
    mode: "all",
    verifyRenderedAnalytics: true,
    json: false,
    help: false,
  };
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    const next = () => {
      index += 1;
      if (index >= argv.length) throw new Error(`${arg} needs a value`);
      return argv[index];
    };
    if (arg === "--base") options.base = next();
    else if (arg.startsWith("--base=")) options.base = arg.slice(7);
    else if (arg === "--routes" || arg === "--route-fixture") {
      options.routeFixture = next();
    } else if (arg.startsWith("--routes=")) {
      options.routeFixture = arg.slice(9);
    } else if (arg === "--analytics" || arg === "--analytics-fixture") {
      options.analyticsFixture = next();
    } else if (arg.startsWith("--analytics=")) {
      options.analyticsFixture = arg.slice(12);
    } else if (arg === "--route-only") options.mode = "route";
    else if (arg === "--analytics-only") options.mode = "analytics";
    else if (arg === "--skip-rendered-analytics") {
      options.verifyRenderedAnalytics = false;
    } else if (arg === "--json") options.json = true;
    else if (arg === "--help" || arg === "-h") options.help = true;
    else throw new Error(`Unknown argument: ${arg}`);
  }
  return options;
}

async function readJson(path) {
  return JSON.parse(await readFile(resolve(process.cwd(), path), "utf8"));
}

function printResult(label, result) {
  if (result.ok) {
    console.log(`OK ${label}: ${JSON.stringify(result.counts)}`);
  } else {
    console.error(`FAIL ${label}: ${result.errors.length} error(s)`);
    for (const error of result.errors) console.error(`  - ${error}`);
  }
}

export async function main(argv = process.argv.slice(2)) {
  let options;
  try {
    options = parseArgs(argv);
  } catch (error) {
    console.error(error.message);
    console.error("Use --help for usage.");
    return 2;
  }
  if (options.help) {
    console.log(`Usage: node scripts/check-route-contract.mjs [options]

Options:
  --base <url>                 Origin to check (default: ${DEFAULT_BASE})
  --routes <path>              Route fixture (default: ${DEFAULT_ROUTE_FIXTURE})
  --analytics <path>           Analytics fixture (default: ${DEFAULT_ANALYTICS_FIXTURE})
  --route-only                 Check route/redirect/anchor/sitemap contracts only
  --analytics-only             Validate analytics migration without HTTP requests
  --skip-rendered-analytics    Skip the rendered /projects protocol check
  --json                       Print the complete result as JSON
  -h, --help                   Show this help`);
    return 0;
  }

  try {
    if (options.mode === "analytics") {
      const analytics = validateAnalyticsMigration(
        await readJson(options.analyticsFixture),
      );
      if (options.json) console.log(JSON.stringify({ ok: analytics.ok, analytics }, null, 2));
      else printResult("analytics migration", analytics);
      return analytics.ok ? 0 : 1;
    }

    const routeFixture = await readJson(options.routeFixture);
    if (options.mode === "route") {
      const routes = await checkRouteContract({
        base: options.base,
        fixture: routeFixture,
      });
      if (options.json) console.log(JSON.stringify({ ok: routes.ok, routes }, null, 2));
      else printResult("route contract", routes);
      return routes.ok ? 0 : 1;
    }

    const analyticsFixture = await readJson(options.analyticsFixture);
    const result = await checkAll({
      base: options.base,
      routeFixture,
      analyticsFixture,
      verifyRenderedAnalytics: options.verifyRenderedAnalytics,
    });
    if (options.json) {
      console.log(JSON.stringify(result, null, 2));
    } else {
      printResult("route contract", result.routes);
      printResult("analytics migration", result.analytics);
      if (result.renderedAnalytics.skipped) {
        console.log("SKIP rendered /projects analytics: fixture has no /projects route");
      } else {
        printResult("rendered /projects analytics", result.renderedAnalytics);
      }
    }
    return result.ok ? 0 : 1;
  } catch (error) {
    console.error(`FAIL checker: ${error.message}`);
    return 2;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  process.exitCode = await main();
}
