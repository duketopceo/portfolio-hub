---
title: Recruiter Showcase - Plan
type: feat
date: 2026-12-16
artifact_contract: ce-unified-plan/v1
product_contract_source: ce-plan-bootstrap
execution: code
---

# Recruiter Showcase - Plan

**Target repo:** duketopceo/portfolio-hub (luke-the-duke.com; Railway deploys every merge to `main`). Base: `main` at the 2026-12-09 merge of #94. Branch: `feat/recruiter-showcase`.

---

## Goal Capsule

- **Objective:** A recruiter or hiring manager who opens luke-the-duke.com learns Luke's role, stack, location and how to contact him from the first screen. Within a minute they have opened one of four flagship projects with measured proof, and they can browse every public project in one place.
- **Means:** Subtract, don't add. Make the name the brand (KTD1). Use four pinned flagships with a single card component (KTD2, KTD3). Cut the home page to about three screens (KTD4), with `/projects` as the searchable archive (KTD5) and one case-study template (KTD6). The cosmic theme stays as the backdrop (KD1).
- **Authority:** Luke's direction on 2026-12-16 ("keep the theme", "work on that"). This plan. `BRAND.md`, `AGENTS.md`, `DESIGN.md`. Earlier plans in `docs/plans/` hold only where this plan is silent.
- **Execution profile:** Work on `feat/recruiter-showcase` and push to one draft PR. Iterate against `ACTIVITY_USE_FIXTURES=1 npm run dev` on a free port, never 3333. Never merge, deploy or force-push.
- **Stop conditions:**
  - Stop if a private repo name, hostname, path or token would reach a public page. `npm run check:privacy` and `check:privacy:built` are the gate.
  - Stop if a change would invent a number that no recorded run supports.
- **Who ships:** Agents implement and push the draft PR. Luke reviews the screenshots, edits case-study copy, and merges.

---

## Product Contract

### Summary

The site keeps its cosmic look but leads with facts a recruiter scans for. The header carries Luke's name, not "Cosmic Intelligence". The home page shows a first screen with role, stack, location and contact, then four flagship projects in one card style, then a compact signal row and a link to the archive. `/projects` becomes the one place to see every public project, with search, filters and tiers. Each flagship dossier reads as a case study.

### Problem Frame

The 2026-12-16 audit ran the site locally with fixtures:

- **Length:** the home page is about 12,000 px tall on desktop and about 21,400 px on a 390 px phone. It renders 36 project cards.
- **First screen:** a dot map takes three quarters of the width. The first screen has no stack keywords, no email, no location and no measured number.
- **Brand:** the header and page titles say "Cosmic Intelligence", so the site reads as a product, not a person.
- **Mixed cards:** the lead band and the capability grids use two different card designs. The grid cards show internal codes ("CI-06") and an orange "View on GitHub" strip.
- **Dead ends:**
  - 19 of 73 catalog entries are private and render as cards a recruiter cannot open.
  - The `military-hardware-db` entry points at `duketopceo/open-military-hardware-db`, which the GitHub API returns as 404.

Recruiter guidance in the research consistently calls for a clear role-and-stack headline, three to five strong projects with live links and measured results, and contact one click away.

### Requirements

**Identity and first screen**

- R1. The header, footer, page title template and OG images name "Luke Kimball". The reticle mark stays.
- R2. The home first screen, at 1440 x 900 and at 390 x 844, shows:
  - name
  - role line
  - stack line
  - location and remote availability
  - a Résumé link
  - an Email link
  - a GitHub link
  - one measured result with a link to its method
- R3. The gravity map stays on home as a secondary visual. On desktop it takes no more than half the first screen's width. Below 768 px it sits below the contact buttons.

**Flagships**

- R4. The pinned flagships are, in order: Orchestral, Argus, Kurultai, Tallyline.
- R5. Each flagship card shows, in this order:
  - poster or thumbnail
  - capability
  - outcome sentence
  - up to two measured values with a method link
  - Live, Code and Case study links, when each exists

**Home length**

- R6. The home page contains only the first screen, the flagship band, the signal row, a link to `/projects` with the public project count, and the closing call to action.
- R7. The home page is no taller than 4,200 px at 1440 x 900 and no taller than 8,000 px at 390 x 844.

**Archive**

- R8. `/projects` lists every public, listed project in ranked order with a text search over name, tagline and stack.
- R9. `/projects` filters by capability (the existing groups) and by status: Live, Released, Experiment.
- R10. Tier A and B projects render as cards. Tier C and untiered projects render collapsed under "Smaller tools", one line each.
- R11. Private projects render as one line ("Plus N private and client projects, details on request") with no per-project card or name.
- R12. The gravity map on `/projects` stays behind the existing `?map=gravity` view and is offered as a "Map view" toggle.

**Case study**

- R13. A flagship dossier opens with Problem, Approach, One hard decision, and Result, before the existing Backend, Services and Activity sections.
- R14. The Result section shows only measured values that already exist in the catalog's `measured` entries, or no number at all.

**Cleanliness**

- R15. No card on any page shows an internal registry code ("CI-NN").
- R16. No public page links to a GitHub repo that the catalog sync cannot resolve.
- R17. The live WebGL background runs only on `/`. Every other route shows the static plate.

**Repo health**

- R18. The Supply Chain Security workflow passes on the branch:
  - no high or critical `npm audit` findings
  - Gitleaks passes with `.mcp.json` allowlisted, since the file holds only a `${AUTH_TOKEN}` placeholder
  - OSV-Scanner uploads its SARIF file
  - Trivy passes
- R19. Dependabot version updates are configured for npm and GitHub Actions.

### Key Decisions

- KD1. **Keep the cosmic theme as the backdrop, not the content.** (session-settled: user-directed — chosen over a plainer recruiter-standard theme: Luke said "keep the theme" after the trade-off was shown.) Governs R3, R17.
- KD2. **Four flagships: Orchestral, Argus, Kurultai, Tallyline. Open Computer moves to the archive.** (session-settled: user-approved — chosen over the 2026-11-10 five-lead list: Open Computer has no measured result, release or live link; Luke replied "work on that".) Governs R4.
- KD3. **The name is the brand.** "Cosmic Intelligence" stays as the theme's name in `BRAND.md` and the About page only. Governs R1.

### Success Criteria

- At 1440 x 900, a screenshot of `/` with no scrolling contains R2's eight items.
- At 1440 x 900, a click from `/` reaches a flagship case study with a measured number and a method link.

### Scope Boundaries

- Not in scope: a new theme, new 3D scenes, new videos, or changes to the narration pipeline in `scripts/media`.
- Not in scope: the résumé document's content or layout, beyond its title-template brand change from R1.
- Considered and not built: an A/B test of theme variants. Traffic is too low for a result. Revisit after Umami shows more than 1,000 monthly visits.
- Considered and not built: a separate `/flagships` route. The home band already serves that purpose.

### Deferred to Follow-Up Work

- Off-site, Luke-owned:
  - set the GitHub display name to "Luke Kimball" and add a bio
  - pin the four flagships and portfolio-hub
  - rewrite the profile README to lead with them
  - set each flagship repo's homepage field
- Flagship repos:
  - get Orchestral's `error-triage` workflow and Kurultai's `CI` workflow green on `main`
  - fix Argus's `model-catalog` workflow
  - tag an Orchestral release
- Add a Kurultai retrieval eval number once a recorded run exists (R5 of `docs/plans/2026-11-10-0108-feat-ai-role-positioning-plan.md`).
- Split `src/app/globals.css` (6,805 lines) into layers (roadmap U5).
- Archive older plans into `docs/plans/archive/`.
- Close stale drafts #93 and #103.
- Check Cloudflare Bot Fight Mode. A browser user agent from a cloud IP received the "Just a moment..." challenge.

### Sources

- Ladders eye-tracking study, as summarised by ShowProof: 6 to 7.4 seconds on a first résumé pass. https://showproof.io/guides/how-recruiters-read-developer-portfolios/
- Weekday: 3 to 5 working projects, each with a live link, code and a short case study. https://www.weekday.works/post/developer-portfolio
- Slategit: problem, trade-off and result read as evidence, unlike badge rows. https://slategit.com/blog/software-engineer-portfolio-what-to-include-2026
- landedjobs/ai-engineer-portfolio-projects: live URLs, eval numbers and cost figures rank high for AI roles. https://github.com/landedjobs/ai-engineer-portfolio-projects

---

## Planning Contract

### Key Technical Decisions

- KTD1. **Brand change is a copy change in existing components.** Edit `Header.tsx`, `Footer.tsx`, the `layout.tsx` title template and the OG image text. Do not rename CSS classes like `cosmic-*`. Instantiates KD3.
- KTD2. **Pins stay in `src/data/ranking-pins.ts` and `DEFAULT_PIN_COUNT` drops to 4.** The ranking core, snapshot and video queue already read from those two values, so every page follows. Instantiates KD2.
- KTD3. **One card component.** `LeadProjectCard` becomes the single `ProjectCard` with a `variant` prop (`flagship`, `archive`). The old `ProjectCard` grid styling and its `registryIndex` "CI-NN" label are removed, along with the CSS only they use. This removes a parallel card system rather than adding a third.
- KTD4. **Home composes existing parts.** The first screen reuses `basics` from `src/data/resume.ts` for name, label, email, location and profiles, so the résumé and home cannot drift. The proof strip reads the first flagship's first `measured` entry. `FilterBar` and `CapabilityGroups` leave the home page.
- KTD5. **The archive extends `FilterBar` in place.** Add a search input and a status filter to the existing client component. Derive status from existing data:
  - Live: `isProjectLive`
  - Released: latest release present
  - Experiment: everything else

  Tier grouping reads `curated.showcaseCard.tier`. Private entries are counted server-side and never sent to the client by slug.
- KTD6. **Case study fields reuse the showcase shape.** Add an optional `caseStudy` object to the curated schema with `problem`, `approach`, `decision` and `result`. These mirror the existing `showcase.problem` / `approach` / `outcomes` names. Render it through `DossierSection` at the top of `DossierBody`. Copy for the four flagships is drafted from each repo's README and marked for Luke's edit in the PR.
- KTD7. **Live background is gated by route in `SiteBackground`.** When the pathname is not `/`, render the plate and skip mounting `CosmosLive`. `src/lib/cosmos-mode.ts` and the scene components stay untouched.
- KTD8. **Supply-chain fixes use `overrides` in `package.json` for transitive `cross-spawn` and `dompurify`.** Add a `.gitleaks.toml` allowlist for `.mcp.json`, and fix the OSV step's missing `sarif_file`. Add `.github/dependabot.yml`.

### High-Level Technical Design

```mermaid
flowchart TB
  subgraph Home["/ (about 3 screens)"]
    F[First screen: basics + proof strip + small gravity map]
    B[Flagship band: 4 x ProjectCard variant=flagship]
    S[SignalGlance]
    A[Link: All N public projects]
  end
  subgraph Projects["/projects"]
    Q[Search + capability + status filters]
    T[Tier A/B cards: ProjectCard variant=archive]
    C[Smaller tools: one-line rows]
    P[Private count line]
    M[Map view toggle]
  end
  subgraph Dossier["/projects/slug"]
    CS[Case study: Problem / Approach / Decision / Result]
    EX[Existing sections]
  end
  RP[ranking-pins.ts, 4 pins] --> B
  RP --> T
  RES[resume.ts basics] --> F
  CAT[catalog measured + caseStudy] --> F
  CAT --> CS
```

### Assumptions

- The four flagships' `measured` entries and media in the catalog are current as of 2026-11 and need no new runs.
- `ACTIVITY_USE_FIXTURES=1` gives deterministic data for visual baselines, as PR #112 established.

---

## Implementation Units

### U1. Supply-chain and dependency health

**Goal:** Supply Chain Security goes green, and Dependabot is on.
**Requirements:** R18, R19
**Dependencies:** none
**Files:**
- `package.json`
- `package-lock.json`
- `.gitleaks.toml`
- `.github/workflows/supply-chain-security.yml`
- `.github/dependabot.yml`

**Approach:**
1. Add overrides for `cross-spawn` (patched 7.x) and `dompurify` (>= 3.5.0), then regenerate the lockfile.
2. Allowlist `.mcp.json` for the `generic-api-key` rule only.
3. Give the OSV upload step its `sarif_file` input.
4. Configure weekly npm and GitHub Actions updates.

**Test expectation:** none, because this is config. Proof is `npm audit --audit-level=high` exiting 0 locally and the workflow passing on the PR.
**Verification:** All six Supply Chain Security jobs pass on the PR.

### U2. Name as brand

**Goal:** Every page names Luke Kimball.
**Requirements:** R1
**Dependencies:** none
**Files:**
- `src/components/Header.tsx`
- `src/components/Footer.tsx`
- `src/app/layout.tsx`
- `src/app/projects/[slug]/opengraph-image.tsx`
- `src/app/page.test.tsx`

**Approach:** Copy changes only (KTD1). The About page keeps one sentence that names the theme.
**Patterns to follow:** existing `metadata` in `src/app/layout.tsx`.
**Test scenarios:**
- Rendering the header shows "Luke Kimball" as the brand link text, with an accessible name of "Luke Kimball home".
- The default document title is "Luke Kimball", and the template yields "Work · Luke Kimball".

**Verification:** `rg "Cosmic Intelligence" src` returns only the About page and `resume.ts` prose.

### U3. Four flagships

**Goal:** Orchestral, Argus, Kurultai and Tallyline lead every ranked list.
**Requirements:** R4
**Dependencies:** none
**Files:**
- `src/data/ranking-pins.ts`
- `src/lib/ranking-core.ts`
- `src/lib/ranking.test.ts` (or the existing ranking test file)
- `src/lib/video-queue.test.ts`

**Approach:** Remove `open-computer` from the pins and set `DEFAULT_PIN_COUNT` to 4 (KTD2). Update tests that assert five leads.
**Test scenarios:**
- `leadProjects(rankProjects(all))` returns exactly those four slugs, in that order.
- `open-computer` appears in the ranked rest, ordered by its snapshot score.
- A pinned slug missing from the listed set is filled by the next ranked project, and the substitution is logged.

**Verification:** Ranking and video-queue tests pass.

### U4. One card component

**Goal:** One card design serves the home flagships and the archive.
**Requirements:** R5, R15
**Dependencies:** U3
**Files:**
- `src/components/ProjectCard.tsx`
- `src/components/LeadProjectCard.tsx` (deleted)
- `src/components/CapabilityGroups.tsx`
- `src/components/FilterBar.tsx`
- `src/app/globals.css`
- `src/components/ProjectCard.release.test.tsx`
- `src/components/FilterBar.test.tsx`

**Approach:** Move the `LeadProjectCard` markup into `ProjectCard` with a `variant` prop (KTD3). Delete the old grid card markup, the `registryIndex` prop and the CSS selectors only they used.
**Patterns to follow:** `MetricRow`, `ActionRow` and `MediaFrame` from `src/components/design`.
**Test scenarios:**
- A flagship card for Orchestral renders its outcome, "14 of 16 runs (88%)", a method link, and a Code link.
- A card for a project with no `measured` entries renders no metric row and no empty container.
- A card for a project with no live URL renders no Live link.
- No rendered card contains text matching `CI-\d+`.

**Verification:** `LeadProjectCard` no longer exists. The card tests pass.

### U5. Home rebuild

**Goal:** Home is a first screen, the flagship band, signal, an archive link and a closing call to action.
**Requirements:** R2, R3, R6, R7
**Dependencies:** U2, U3, U4
**Files:**
- `src/app/page.tsx`
- `src/app/globals.css`
- `src/app/page.test.tsx`
- `tests/visual/portfolio.spec.ts`

**Approach:**
1. Build the first screen from `basics` and the first flagship's first `measured` entry (KTD4).
2. Put the stack line and location under the role line.
3. Order the buttons: Résumé, Email, GitHub.
4. Constrain the gravity map to half width on desktop, and place it after the buttons on narrow screens.
5. Remove `FilterBar` from home. Add the link "All N public projects →", where N is the count of public, listed projects.

**Test scenarios:**
- The home HTML contains `mailto:hello@luke-the-duke.com`, the résumé link, the GitHub profile link, "Provo", and the stack line.
- The home HTML contains "14 of 16 runs" and a link to Orchestral's method anchor.
- The home HTML contains exactly four flagship cards and no `catalog-grid`.
- The archive link's count equals the number of public, listed projects.
- Visual: at 1440 x 900, the page height is at most 4,200 px. At 390 x 844, it is at most 8,000 px.

**Verification:** Unit and visual tests pass. Screenshots at both sizes go in the PR.

### U6. Archive on /projects

**Goal:** One page to see every public project, searchable and filterable.
**Requirements:** R8, R9, R10, R11, R12, R16
**Dependencies:** U4
**Files:**
- `src/app/projects/page.tsx`
- `src/components/FilterBar.tsx`
- `src/components/CapabilityGroups.tsx`
- `src/data/catalog/military-hardware-db.json`
- `src/components/FilterBar.test.tsx`

**Approach:**
1. Add a search input and status pills to `FilterBar` (KTD5). Search matches name, tagline and stack case-insensitively.
2. Render tier A and B as cards. Put tier C and untiered entries in a "Smaller tools" list, collapsed by default.
3. Count private projects in the server component and pass only the number.
4. Move the gravity map behind a "Map view" toggle that sets `?map=gravity`.
5. Fix the broken repo reference, or mark the entry unlisted if the repo is gone.

**Test scenarios:**
- Typing "rust" leaves only projects whose stack or tagline contains Rust, including Kurultai.
- Selecting "Live" shows only projects where `isProjectLive` is true.
- Search and capability filter combine (AND). Clearing both restores the full ranked list.
- A search with no match shows "No projects match" and a Clear button.
- The private line shows the private count, and no private slug or name appears in the HTML.
- Tier C projects are absent from the card grid and present in "Smaller tools".

**Verification:** The FilterBar tests pass. `npm run check:privacy:built` passes.

### U7. Case-study template

**Goal:** Each flagship dossier reads as Problem, Approach, Decision, Result.
**Requirements:** R13, R14
**Dependencies:** none
**Files:**
- `src/data/catalog/schema.ts`
- `src/components/dossier/DossierBody.tsx`
- `src/components/dossier/CaseStudy.tsx` (new)
- `src/data/catalog/orchestral.json`
- `src/data/catalog/argus.json`
- `src/data/catalog/kurultai.json`
- `src/data/catalog/tallyline.json`
- `src/components/dossier/dossier-mode.test.tsx`
- `src/data/catalog/catalog.test.ts`

**Approach:**
1. Add the optional `caseStudy` schema (KTD6).
2. Render it first in `DossierBody`.
3. Build the Result section from existing `measured` entries.
4. Draft the copy for each flagship from its public README only, and flag every case-study block for Luke's edit in the PR description.

**Test scenarios:**
- The Orchestral dossier renders the four headings in order, before "Backend".
- A dossier without `caseStudy` renders exactly as before.
- Result contains no number that is absent from `measured`.
- The schema rejects a `caseStudy` with an empty `problem`.

**Verification:** The dossier and catalog tests pass.

### U8. Live background on home only

**Goal:** WebGL runs only where it earns its cost.
**Requirements:** R17
**Dependencies:** none
**Files:**
- `src/components/SiteChrome.tsx`
- `src/components/SiteChrome.test.tsx` (new)

**Approach:** Gate `CosmosLive` on the pathname `/` (KTD7).
**Test scenarios:**
- On `/`, with live mode, the background has `data-cosmos="live"`.
- On `/projects`, with live mode, the background has `data-cosmos="static"` and does not mount `CosmosLive`.

**Verification:** The tests pass. Manual check: no WebGL canvas on `/projects`.

---

## Verification Contract

- `npm run lint`: ESLint, the design-system check and the privacy check.
- `npm run test`: Vitest.
- `npm run build`, then `npm run check:privacy:built`.
- `npx playwright test`, with visual baselines updated only for routes this plan changes, run on fixtures.
- The draft PR's CI and Supply Chain Security workflows pass.

## Definition of Done

- Every unit's verification holds, and the commands above pass locally.
- The PR includes screenshots of `/`, `/projects` and `/projects/orchestral` at 1440 x 900 and 390 x 844.
- `LeadProjectCard`, the "CI-NN" label, and every CSS selector left unused by U4 and U5 are removed.
- No abandoned-attempt code remains in the diff.
- The PR description lists the off-site follow-ups from Deferred to Follow-Up Work, and flags the case-study copy for Luke's edit.
