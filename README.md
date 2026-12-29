<p align="center">
  <img src="assets/brand/wordmark.png" alt="Cosmic Intelligence" width="420" />
</p>

# portfolio-hub

<p align="center">
  <img src="docs/assets/social.png" alt="portfolio-hub — cosmic portfolio" width="640" />
</p>

**Live site:** [luke-the-duke.com](https://luke-the-duke.com)  
**Repo:** Next.js 16 app that powers Luke Kimball’s personal engineering portfolio.

I build OpenRouter-native systems that compound — agent harnesses, knowledge layers, production platforms, and the ops layer behind them. This site is how hiring managers and collaborators see that work: curated dossiers, live activity, and a direct hire path.

| Link | Purpose |
|------|---------|
| [luke-the-duke.com](https://luke-the-duke.com) | Homepage — capability navigator + measured work |
| [/hire](https://luke-the-duke.com/hire) | Hire conversation |
| [/resume](https://luke-the-duke.com/resume) | Web résumé |
| [/projects](https://luke-the-duke.com/projects) | Searchable project registry |
| [/about#now](https://luke-the-duke.com/about#now) | Current work and public pull requests |
| [/openrouter](https://luke-the-duke.com/openrouter) | OpenRouter demos |

---

## What Cosmic Intelligence is

**Cosmic Intelligence** is the brand and design system for this portfolio — deep-space dark UI, white-on-black Star Chart survey plates, modular “worlds” on orbital rails, and dossier pages for each repository. It is the canonical hub; other projects in the ecosystem link back here.

The homepage pairs an editorial first screen with a **capability navigator**:

- **Seven capability groups** — each group is a planet; its repository moons lead to public dossiers or policy-approved actions.
- **Complete server fallback** — the initial HTML contains the same group/repository hierarchy without a canvas. The enhanced scene mounts only after pointer, focus, or touch engagement and a real first frame.
- **Stable first paint** — static routes ship their full HTML instead of a route-level spinner that would be replaced after streaming. Decorative WebGL stays off the initial critical path.
- **Selected work and measured proof** — ranking-pinned projects and curated evidence stay in the reading flow, with no retired lead-card grid.
- **Current activity** — public GitHub signal with an honest source/as-of state, plus a direct hire path.

Each group and repository visual comes from the validated capability-orbit
DTO, not from the retired homepage solar-system layout. The old `PlanetNode`
primary/secondary orbit composition is no longer how `/` is built.

---

## Catalog & capability navigator

All projects live in **`src/data/catalog/*.json`** and are validated into
**`src/data/projects.ts`** — the single source of truth. Nothing is
auto-discovered from GitHub.

Homepage and registry use three explicit models:

| Surface | Source of truth | What it renders |
|---------|-----------------|-----------------|
| Selected work | `src/data/ranking-pins.ts` + `src/lib/ranking.ts` | Four pinned flagship rows, then the full registry link |
| Capability navigator | `src/lib/capability-orbit.ts` + `src/data/capability-meta.ts` | Seven capability groups and every listed repository |
| `/projects` registry | `src/lib/ranking.ts` + client filters | Searchable list view with an optional capability map |

**Adding a repo:** follow **[docs/PROJECT-CATALOG-SOP.md](docs/PROJECT-CATALOG-SOP.md)** — slug, dossier copy, deployments, and privacy rules.

**Navigator details:** see **[docs/planets.md](docs/planets.md)** for the DTO,
interaction model, and paired navigator/starfield capability policy.

**Activity pipeline:** GitHub App → `src/lib/github-activity.ts` →
`src/lib/signal-summary.ts` → the homepage `ActivityLedger`.

## Local development

```bash
git clone https://github.com/duketopceo/portfolio-hub.git
cd portfolio-hub
npm ci
cp .env.example .env.local   # optional: GITHUB_APP_* or GITHUB_TOKEN
npm run dev                  # http://localhost:3000
```

| Command | Purpose |
|---------|---------|
| `npm run dev` | Dev server (port 3000) |
| `npm run test` | Vitest (helpers + orbit/activity) |
| `npm run lint` | ESLint + `check:design` + `check:privacy` |
| `npm run test:visual` | Playwright route baselines (`tests/visual/`) |
| `npm run build` | Production build |

Fixtures for activity UI without GitHub: `ACTIVITY_USE_FIXTURES=1 npm run dev`.

Secrets stay server-side — see **[docs/SECURITY-ENV.md](docs/SECURITY-ENV.md)** and **[docs/GITHUB-APP.md](docs/GITHUB-APP.md)**.

---

## Deployment (Railway)

**Production:** Railway GitHub-connected service **`portfolio-hub`**. Push to `main` → `Dockerfile` + `railway.json` build → healthcheck on `/api/health` → **luke-the-duke.com**.

| Item | Detail |
|------|--------|
| Config | `railway.json`, `Dockerfile` |
| Docs | **[docs/RAILWAY.md](docs/RAILWAY.md)** |
| Variables | `GITHUB_APP_*` or `GITHUB_TOKEN`, optional `GITHUB_USER` |

This is the primary deploy path for this repo. No Swarm step required for site updates.

**Legacy self-hosted Swarm** (homelab cluster1–3) is documented in **[docs/CLUSTER.md](docs/CLUSTER.md)** for reference only — not how luke-the-duke.com ships today.

---

## Repo layout (high level)

```
src/
├── app/                    # App Router (/, /projects, /about, /hire, /resume, …)
├── components/
│   ├── capability-orbit/   # Homepage navigator, preview, and fallback
│   ├── scene/              # Shared Three.js lifecycle and visual primitives
│   ├── design/             # PageShell, ProjectRow, EvidenceTable, actions
│   ├── dossier/            # Project detail sections
│   └── cosmos/             # Paired live/static starfield host
├── data/
│   ├── catalog/            # Curated JSON project entries
│   ├── projects.ts         # Validated catalog loader
│   ├── capability-meta.ts  # Seven public capability ids and labels
│   └── deployments.ts      # Live URL mapping
└── lib/
    ├── capability-orbit.ts # Strict publish-safe navigator DTO
    ├── cosmos-mode.ts      # Shared navigator/starfield tier decision
    ├── ranking.ts          # Selected-work and registry order
    └── signal-summary.ts   # Public activity summary
```

---

## API

`GET /api/repos` — JSON list of enriched catalog projects (ISR).  
`GET /api/activity` — homepage activity showcase.  
`GET /api/activity/[slug]` — per-project activity timeline.  
`GET /api/github/pulls` — open pull requests across the curated repos.  
`GET /api/github/repo/[repoName]/summary` — per-repo summary for one curated repo.  
`GET /api/health` — Railway health probe.  
`GET /openrouter/api/bakeoff` — committed three-model coding comparison snapshot.

`/api/activity` and `/api/github/repo/[repoName]/summary` currently have no in-app
consumer — the components that called them were removed with the Star Chart
redesign. They are kept because they are advertised in `public/llms.txt`; whether
to retire them is an open product decision, not a cleanup.

The résumé is also served in machine-readable form at `/resume.json` and
`/resume.md` (see `src/data/resume.ts`).

---

## Docs index

| Doc | Topic |
|-----|-------|
| [PROJECT-CATALOG-SOP.md](docs/PROJECT-CATALOG-SOP.md) | Add repos, orbits, planet visuals |
| [RAILWAY.md](docs/RAILWAY.md) | Production deploy |
| [GITHUB-APP.md](docs/GITHUB-APP.md) | Activity + private repo access |
| [CLUSTER.md](docs/CLUSTER.md) | Legacy Swarm (reference) |
| [BRAND.md](BRAND.md) | Star Chart design standard |
| [ROADMAP.md](ROADMAP.md) | Program roadmap |
| [AGENTS.md](AGENTS.md) | Agent / cloud dev notes |

**Version:** `3.1.0` (see [CHANGELOG.md](CHANGELOG.md)).
