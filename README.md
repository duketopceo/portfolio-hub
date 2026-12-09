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
| [luke-the-duke.com](https://luke-the-duke.com) | Homepage — orbits + activity |
| [/hire](https://luke-the-duke.com/hire) | Hire conversation |
| [/resume](https://luke-the-duke.com/resume) | Web résumé |
| [/projects](https://luke-the-duke.com/projects) | Full catalog grid |
| [/now](https://luke-the-duke.com/now) | Transmissions |
| [/openrouter](https://luke-the-duke.com/openrouter) | OpenRouter demos |

---

## What Cosmic Intelligence is

**Cosmic Intelligence** is the brand and design system for this portfolio — deep-space dark UI, white-on-black Star Chart survey plates, modular “worlds” on orbital rails, and dossier pages for each repository. It is the canonical hub; other projects in the ecosystem link back here.

The homepage is not a flat project list. It is a **solar map**:

- **Primary orbit** — five featured systems (Pace Server, Argus, Tallyline, Kurultai, Orchestral)
- **Secondary orbit** — the remaining catalog worlds on offset double rings (same planet module, scaled down)
- **Activity strip** — GitHub App history ingested (~90 days), displayed as condensed charts + grouped PRs with a **7d / 30d / 90d** range toggle

Each planet is a **modular visual** (size, shape, color, optional rings and moons) driven from catalog data — not identical dots.

---

## Catalog & orbits

All projects live in **`src/data/projects.ts`** — the single source of truth. Nothing is auto-discovered from GitHub.

| Tier | Homepage | How to set |
|------|----------|------------|
| **Featured** | Primary orbit (5) | `featured: true` + listed in `HOMEPAGE_FEATURED_SLUGS` |
| **Secondary** | Catalog orbit (rest) | Default for every other catalog entry |
| **Catalog-only** | Grid + dossier only | `orbitTier: "catalog-only"` |

**Adding a repo:** follow **[docs/PROJECT-CATALOG-SOP.md](docs/PROJECT-CATALOG-SOP.md)** — slug, dossier copy, optional `planetVisual`, deployments, privacy rules.

**Orbit helpers:** `src/lib/project-completeness.ts` (featured list, secondary sort) · `src/lib/planet-visual.ts` (planet appearance) · `src/components/planet/PlanetNode.tsx` (shared renderer).

**Activity pipeline:** GitHub App → `src/lib/github-activity.ts` (~90d ingest, ISR) → `src/lib/activity-aggregate.ts` (by day/week, by PR) → `ActivityCondensedPanel`.

---

The five lead planets on `/` are 3D bodies described by a declarative
`planetVisual` spec in each catalog JSON file. To add, restyle or swap a
planet, see [docs/planets.md](docs/planets.md).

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
├── app/                 # Next.js App Router (/, /projects, /about, /hire, …)
├── components/
│   ├── planet/          # PlanetNode — modular orbit worlds
│   ├── activity/        # ActivityCondensedPanel, range toggle, day chart
│   └── dossier/         # Project detail sections
├── data/
│   ├── projects.ts      # Catalog (source of truth)
│   └── deployments.ts   # Live URL mapping
└── lib/
    ├── github-activity.ts
    ├── activity-aggregate.ts
    ├── planet-visual.ts
    └── project-completeness.ts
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
