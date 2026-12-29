# Analytics — Umami

Self-hosted Umami at `https://analytics.pacehq.io`, website ID
`85c70ffd-c5dc-4f8a-a18e-b13bbe101904`. Script loads `afterInteractive` from
`src/app/layout.tsx`, so third-party code runs only after hydration. The
production-build Playwright suite verifies that the script is injected with
this website ID and that the tracker executes. Re-run that test and the route
contract before changing the loading strategy.

No cookies, no PII, no fingerprinting. `npm run check:privacy` runs the privacy
source check — keep it green.

## How tracking works

Two mechanisms, one grammar:

1. **`data-umami-event` attributes** (preferred) — Umami's delegated
   listener picks these up automatically. Use `data-umami-event-<key>`
   for event data. Put them on the element that owns the semantics.
2. **`UmamiOutbound`** (`src/components/UmamiOutbound.tsx`) — one client
   component for observer-derived events that have no single element:
   outbound links, PDF downloads, scroll depth, section impressions.
   It **skips elements with `data-umami-event`** so nothing double-fires.

To instrument something new: prefer `data-umami-event` on the element;
only extend `UmamiOutbound` for scroll/visibility/lifecycle signals.

## U16 preservation contract

The capability-orbit rebuild must preserve route, metadata, machine-readable,
and analytics meaning. The checked-in baseline is independent of
`scripts/site-map.mjs` reachability: sitemap and link traversal are things the
checker verifies, not sources it trusts for discovery.

| Fixture | Baseline |
|---|---|
| `tests/fixtures/route-contract.json` | 96 direct-response routes: 42 HTML dossier/page entries, 2 not-found entries, 15 API/machine entries, and 37 share-image entries; 64 redirects; 29 anchor contracts; 45 sitemap URLs |
| `tests/fixtures/analytics-migration.json` | 40 live or source-defined controls, 7 approved legacy removals, 3 new navigator events, 7 capability destinations, and the frozen 7-event `/projects` protocol |

The route fixture includes all 36 dossiers and their OG-image routes, even
when no page links to them. It also includes APIs, resume formats, robots,
llms.txt, canonical/metadata/OG contracts, stable anchors, and the Sentry
`/monitoring` rewrite contract. Generated dossier OG-image query hashes are
normalized to `?<generated>` while origin and pathname remain exact.
Stable semantic IDs are preserved; React-generated `_R_`, `B:*`, `S:*`, and
similar IDs are excluded.

Conditional anchors stay in the inventory with explicit route conditions. The
U15 dossier rules require deployment/services and full case-study anchors only
when the source has those sections. The U14 registry rule makes
`gravity-list-full-*` absent in the default list view and required after map
selection. The checker exercises `#catalog-view-map` in Chromium, verifies the
map anchors and events, and fails if a map-only event appears in list HTML.

Run the gate against a running production or preview server:

```bash
node scripts/check-route-contract.mjs --base http://127.0.0.1:3100
npx vitest run scripts/check-route-contract.test.mjs
```

The route pass also uses the Playwright Chromium install for the conditional
map view. Run `npx playwright install chromium` once on a fresh checkout. The
browser blocks third-party requests, so map verification depends only on the
fixture server.

Focused modes:

```bash
# Routes, redirects, anchors, metadata, and machine documents only.
node scripts/check-route-contract.mjs --route-only --base http://127.0.0.1:3100

# Static migration structure only; no HTTP requests.
node scripts/check-route-contract.mjs --analytics-only

# Routes plus static migration; skips rendered event checks, but route-only
# map anchors are still browser-verified when the fixture declares them.
node scripts/check-route-contract.mjs --base http://127.0.0.1:3100 \
  --skip-rendered-analytics
```

`--routes` and `--analytics` override fixture paths. `--json` emits the full
result. A route that still appears in `sitemap.xml` but returns the wrong
status, content type, body, metadata, canonical, or OG data fails the gate.
An anchor-only destination also fails when its target disappears even if
links to that fragment remain. Redirect checks inspect the original 3xx
response without following it.

## Homepage navigator migration

The landing map and the `/projects` registry map have different contracts.
Homepage changes must not leak into `/projects`.

| Control | Pre-rebuild event and payload | Rebuild successor | Destination |
|---|---|---|---|
| Landing-map capability group | `gravity-group` with `group` | `group-select` with `group` | `/projects?group=<id>` |
| Landing-map flagship lead | `gravity-lead-open` with `slug` | `moon-open` with `slug`, `group` | `/projects/<slug>` |
| Landing-map preview path | same lead activation | `preview-open` with `slug`, `group` | In-place project preview |
| `/projects` registry capability group | `gravity-group` with `group` | **Unchanged** | In-place filter and `#project-catalog`; share URL keeps `?group=<id>` |
| `/projects` registry flagship lead | `gravity-lead-open` with `slug` | **Unchanged** | `/projects/<slug>` |

The three new names are deliberate:

| Event | Payload | Meaning |
|---|---|---|
| `group-select` | `group` | Activate a homepage capability group; its archive destination remains group-filtered |
| `moon-open` | `slug`, `group` | Open a project dossier from a moon |
| `preview-open` | `slug`, `group` | Open a project preview without leaving the homepage |

`moon-open` is the direct-dossier successor. `preview-open` is the alternate
non-navigating path. The added `group` property preserves the navigator context
that the old lead event did not carry.

All seven homepage navigator group destinations are fixed:

| Group ID | Destination |
|---|---|
| `evals-routing` | `/projects?group=evals-routing` |
| `retrieval-memory` | `/projects?group=retrieval-memory` |
| `agents-computer-use` | `/projects?group=agents-computer-use` |
| `desktop-devtools` | `/projects?group=desktop-devtools` |
| `platforms-web` | `/projects?group=platforms-web` |
| `mobile-apps` | `/projects?group=mobile-apps` |
| `hardware-sim` | `/projects?group=hardware-sim` |

## Frozen `/projects` event protocol

`/projects` keeps the pre-rebuild event names and payload meanings. The
homepage's `group-select`, `moon-open`, and `preview-open` names do not replace
these registry events. The checker validates this table statically, against
default list HTML, and against the DOM after `#catalog-view-map` is activated.
Map-only events must be absent from the default list view.

| Event | View | Exact payload keys | Behavior |
|---|---|---|---|
| `catalog-search` | list | none | Apply the search query in place |
| `catalog-filter` | list | `group` | Apply a capability-group filter |
| `catalog-status` | list | `status` | Apply `all`, `live`, `released`, or `experiment` |
| `lead-card-open` | list | `slug`, `kind` | Open a flagship card; `kind` is `video` or `dossier` |
| `survey-file-open` | list | `slug`, `kind` | Open a showcase-eligible archive card |
| `gravity-group` | map | `group` | Filter the registry and scroll to `#project-catalog` |
| `gravity-lead-open` | map | `slug` | Open a registry-map flagship dossier |

“Exact payload keys” includes the absence of keys for `catalog-search`. Do not
add a `query` property to that event without changing the fixture and this
contract together. Search queries can contain private text; the baseline
intentionally records only the filter action, not its contents.

## Current event catalog

### Home and project entry points

| Event | Data | Fires on |
|---|---|---|
| `home-proof` | `slug` | Hero measured-proof link to `/projects/<slug>#evidence` |
| `home-cta` | `target` (`resume`, `github`, `all-projects`, `hire`, `about`) | Homepage résumé, GitHub, all-projects, hire, and about CTAs |
| `contact-email` | `source` (`home`, `hire`, `contact`, `hire-close`) | Email CTA on the relevant surface |
| `group-select` | `group` | Activate a homepage capability group; destination is the group-filtered registry |
| `preview-open` | `slug`, `group` | Open a homepage repository preview without leaving the page |
| `moon-open` | `slug`, `group` | Open a project dossier from the homepage preview |
| `gravity-group` | `group` | Capability group on the `/projects` registry map only |
| `gravity-lead-open` | `slug` | Flagship lead on the `/projects` registry map only |
| `lead-card-open` | `slug`, `kind` (`video`/`dossier`) | Flagship ProjectCard figure in the `/projects` list view |
| `survey-file-open` | `slug`, `kind` on ProjectCard; `slug`, `source=hire` on `/hire` | Archive-card figure and hire featured-work card |
| `signal-project` | `slug`, `state` (`moving`/`quiet`) | Project link in the home engineering-signal glance |
| `signal-more-moving` | none | “More moving” link in the signal glance |
| `catalog-search` | none | `/projects` search input |
| `catalog-filter` | `group` | `/projects` capability pill |
| `catalog-status` | `status` | `/projects` status pill |
| `sphere-dot-open` | `slug` | Project dot on `/projects/sphere` |

### Dossier, demo, and résumé

| Event | Data | Fires on |
|---|---|---|
| `media-play` | `kind` (`release`/`demo`), `slug` | Play button on a dossier video |
| `demo-open-external` | `url` | External-open link in an embeddable demo |
| `demo-embed-load` | `url` | Load-embed button in an embeddable demo |
| `demo-launch` | `url` | Launch card for a non-embeddable demo |
| `resume-download` | see variants below | Explicit résumé format/download link |
| `resume-view` | `from=hire` | “View web résumé” CTA on `/hire` |

The demo events are defined by `DemoEmbed` even though none appeared in the
baseline prerendered dossier HTML. They remain preserved component contracts;
lack of a current call site is not approval to remove them.

`resume-download` variants are not interchangeable:

| Surface | Data |
|---|---|
| `/resume` JSON link | `format=json` |
| `/resume` Markdown link | `format=markdown` |
| `/resume` PDF link | `format=pdf` |
| `/hire` PDF CTA | `format=pdf` |
| Dossier footer PDF link | `format=pdf`, `from=dossier-footer` |
| Delegated PDF fallback for a link with no explicit event | `format=pdf`, `from=<pathname>` |

### Lifecycle and unmounted source controls

| Event | Data | Fires on |
|---|---|---|
| `outbound-link` | `url` (external host), `from` (pathname) | External anchor without an explicit event |
| `scroll-depth` | `depth` (`25`/`50`/`75`/`100`), `page` | Each threshold once on `/projects/*` and `/demos/*` |
| `dossier-section-view` | `page`, `section` | `DossierSection`/`EvidencePanel` entering the viewport on deep pages |
| `not-found` | `path` | 404 page mount |
| `orbit-marker` | `slug`, `tier` | `PlanetNode` contract; no current production call site |

`orbit-marker` is intentionally retained in the migration fixture. The old
catalog documented it, and the source component still defines it. Do not treat
its current lack of rendering as permission to delete its contract.

The previous catalog omitted `home-proof`, `home-cta`, `lead-card-open`,
`catalog-search`, `catalog-status`, `signal-more-moving`, `gravity-group`, and
`gravity-lead-open`. They are now first-class entries above. It also described
`survey-file-open` as always carrying `source`; ProjectCard actually uses
`kind`, while only the hire featured card uses `source`. `resume-view` carries
only `from`, not `format`.

## Approved legacy removals

These events appeared in the old documentation but were already absent from
the pre-rebuild source. `tests/fixtures/analytics-migration.json` records each
as `removed-before-baseline` with `approvedRemoval: true`; this is not a
blanket approval to remove controls that still exist.

| Retired event | Replacement | Reason |
|---|---|---|
| `live-site` | `outbound-link` | No explicit live-site control; external links use the delegated tracker |
| `live-demo` | `outbound-link` | No explicit live-demo control; external links use the delegated tracker |
| `github-repo` | `outbound-link` | No explicit repository control; repository links use the delegated tracker |
| `intro-choice` | none | The documented first-visit overlay is not in the baseline |
| `intro-dismiss` | none | The documented first-visit overlay is not in the baseline |
| `catalog-view` | none | The documented Open PRs view toggle is not in the baseline |
| `catalog-sort` | none | The documented sort control is not in the baseline |

## UTM convention

Umami auto-captures `utm_source`/`utm_medium`/`utm_campaign`. When sharing
links, tag them:

```
https://<site>/?utm_source=linkedin&utm_campaign=job-hunt-2026
https://<site>/projects/kurultai?utm_source=resume
```

## Dashboard checklist (operator, one-time)

- [ ] Mark `contact-email` and `resume-download` as **Goals** in the
      website settings — gives funnel conversion on the dashboard.
- [ ] Enable the weekly email report for the website.
- [ ] Verify event props under Events → `<event>` → breakdown after first
      real traffic.

## Verification recipe (real browser)

Headless Chromium on Asahi is flaky — prefer BrowserOS via raw CDP on
`127.0.0.1:9107` (the running browser's debug port; the `browseros-server`
daemon expects :9108 — that mismatch is a separate infra bug).

1. Start the app under test on port 3100.
2. `PUT http://127.0.0.1:9107/json/new?http://127.0.0.1:3100/…` → grab
   `webSocketDebuggerUrl`.
3. `Runtime.evaluate` probes:
   - `typeof window.umami` → `"object"`
   - `performance.getEntriesByType("resource")` filtered to `pacehq` /
     `api/send` → script load + beacons
   - `document.querySelectorAll("[data-umami-event]").length` → tracked
     elements present
4. To spy on events: before interaction,
   `window.__calls=[]; const t=umami.track.bind(umami); umami.track=(e,d)=>{__calls.push([e,d]);t(e,d)}`
   then drive scroll/clicks and read `__calls`.
5. On the rebuilt homepage, verify `group-select`, `moon-open`, and
   `preview-open` payloads and destinations. On `/projects`, verify the seven
   frozen protocol events instead. Use
   `scripts/check-route-contract.mjs` for deterministic route/metadata
   coverage before doing browser-level interaction checks.

## Deferred

- Public stats surface (visitor counter, shared dashboard link) — revisit
  once real traffic exists.
- `guide-*` events — land with the Portfolio Guide implementation.
- First-party script proxy (`/_a/script.js`) — only if blockers bite.
