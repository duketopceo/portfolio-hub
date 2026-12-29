---
title: Capability Orbit Site Rebuild - Plan
type: feat
date: 2026-12-29
deepened: 2026-12-29
artifact_contract: ce-unified-plan/v1
product_contract_source: ce-plan-bootstrap
execution: code
---

# Capability Orbit Site Rebuild - Plan

**Target repo:** `duketopceo/portfolio-hub`

**Source baseline:** `0014fc3bc0bf743287db5a1abdd6f6b89a99188b`

## Goal Capsule

- **Objective:** Visitors can understand Luke’s work, verify the strongest evidence, and reach any relevant case study through a fast site whose homepage navigator works with mouse, keyboard, touch, and a static fallback.
- **Means:** Rebuild the presentation on the existing Next.js and Three.js stack, reuse its low-level orbital primitives in a new capability scene, and enforce the type and privacy boundaries mechanically (KTD2, KTD6, KTD7, KTD8).
- **Authority:** The confirmed rebuild scope governs. Existing routes, catalog meaning, privacy rules, and machine-readable contracts remain authoritative unless this plan names a migration. Repository `AGENTS.md` and the canonical `AGENTS.md` govern execution.
- **Stop conditions:** Stop for a private-data leak, a lost route or anchor contract, a canvas-only repository path, fabricated evidence, or failing required checks. Recompute catalog counts from source if the baseline inventory changes.
- **Execution profile:** Deep, phased delivery. Characterize existing scene behavior before preparing low-level primitives, test the interaction model before wiring rendering, and keep every unit’s tests and lint green.
- **Finish and ship:** `ce-work` executes all units and opens phase PRs against `feat/capability-orbit-site-rebuild`. Merge those PRs into the integration branch as checks pass. Only the final release PR reaches `main`, after every phase and the full visual gate pass, so production never ships a mixed old/new site.

---

## Product Contract

### Summary

Preserve Luke Kimball’s first-screen identity and black orbital language. Replace the homepage’s current capability map with a Three.js navigator: seven capability planets form the outer ring, repository moons appear around the focused planet, and a repository preview leads to the real case study or public destination.

Rebuild everything below that hero and every inner-page presentation. Keep the catalog, evidence, routes, and integrations. Use Archivo and JetBrains Mono with eight enforced size tokens. OpenRouter’s useful lessons are dated evidence, clear methods, and progressive disclosure, not a purple visual clone.

### Problem Frame

The current homepage ends in a four-card grid, an activity strip, and a generic close. The [production work registry](https://luke-the-duke.com/projects) is about 5,600px tall, and the [Orchestral dossier](https://luke-the-duke.com/projects/orchestral) is about 17,600px tall with most of its length in documentation. Decorative survey language competes with the actual engineering evidence.

The source audit of `src/app/globals.css`, the design-system stylesheets, and component CSS modules found 334 `font-size` declarations and 50 unique CSS values. Eight size tokens exist, but components bypass them. The result is inconsistent type, long pages, and weak paths from claim to proof.

The existing homepage `GravityMap` already models seven capability groups. The requested Three.js interaction can preserve that information architecture while replacing only its presentation. The dormant Three.js scene is substantial, but it models one planet per project and moons as stack/live labels, so its data hierarchy must change.

### Key Decisions

- KD1. **Rebuild the full site, not only the homepage.** The shared shell and every inner page need the same hierarchy and evidence discipline. `(session-settled: user-approved — chosen over a homepage-only rebuild: isolated inner pages would keep the stale system alive.)` Governs R6, R7, R8, R9, R10, R11.
- KD2. **Make the hero a working navigator, not a decorative map.** The words and two-column identity remain; the landing `GravityMap` becomes the capability navigator. Governs R1, R2, R3, R4.
- KD3. **Use capability planets with repository moons.** A planet represents one of the seven capability groups; its moons are all listed repositories in that group, including pinned flagships. Governs R2, R3, R4.
- KD4. **Use two loaded font families and eight size roles.** Archivo handles display/body, JetBrains Mono handles metadata, and no component may invent another size. `(session-settled: user-approved — chosen over the current 50-value sprawl: a small fixed scale makes the rebuild enforceable.)` Governs R12.
- KD5. **Use OpenRouter with Gemini 4 Neon for copy drafting only.** It has no runtime role and cannot create factual claims. Governs R14.

### Actors

- A1. Visitor or recruiter evaluating Luke’s fit and evidence.
- A2. Keyboard, touch, screen-reader, reduced-motion, and low-bandwidth visitor.
- A3. Implementing agent or maintainer extending the catalog and design system.
- A4. Luke, approving customer-facing copy and repository evidence.

### Requirements

**Homepage and navigator**

- R1. Preserve `.landing`, its words, primary actions, proof link, and desktop/mobile composition. Replace only `.landing__map` and the `home-flow` content below it.
- R2. Render seven capability-group planets from `CAPABILITY_IDS`, with every listed project assigned to exactly one group and represented by a repository moon.
- R3. Pointer hover or keyboard focus must zoom toward the active planet, flex the ring, reveal that planet’s moons, and open a transient repository preview when a moon receives hover or focus.
- R4. Pointer movement around the ring must transfer focus smoothly to adjacent planets without stale moons or popups. Touch and keyboard users must reach the same hierarchy without hover.
- R5. Provide a visible motion pause, offscreen/hidden-tab pausing, reduced-motion and Save-Data behavior, low-memory and WebGL-failure fallbacks, and a server-rendered grouped repository list.
- R16. Click, tap, Enter, or Space must pin the current repository preview and expose Open case study and only the public/live actions that actually exist. Fully public groups use View all in this capability; groups containing private moons use View public work in this capability so the destination’s public-only scope is honest.

**Site rebuild**

- R6. Rebuild the homepage below the hero as Selected work, Measured proof, Capabilities, Current activity, and Contact. Show measured evidence only where structured `measured` records exist.
- R7. Rebuild `/projects` with useful search, URL-synchronized filters, a visible map/list choice, dense project results, and complete earlier-work years while preserving the existing map/filter event protocol.
- R8. Rebuild all `/projects/[slug]` pages around problem, approach, decision, result, and progressive documentation. Preserve public/private variants, existing anchors, demos, and share images.
- R9. Keep `/projects/sphere` as the SVG capability explorer, add selection/scope/legend/pause behavior, and preserve its route and sitemap entry.
- R10. Rebuild `/about`, `/hire`, and `/resume`, including their established anchors, direct contact paths, résumé formats, contribution disclosures, and metadata.
- R11. Rebuild the shared header, footer, loading, error, global-error, and not-found surfaces. Preserve every machine/API route, redirect, canonical URL, and analytics meaning unless a replaced control requires a documented event migration.

**System and evidence**

- R12. Enforce exactly two loaded font families and eight named size roles across CSS, CSS Modules, inline styles, SVG text, print output, and share-image code. No allowlist of legacy raw sizes may remain.
- R13. Send only a purpose-built whitelist DTO to the navigator client. Private repository identifiers and URLs must not enter RSC payloads, client bundles, previews, or DOM output.
- R14. Draft new page copy through OpenRouter MCP with `google/gemini-4-neon`, then edit and fact-check it against repository sources before shipping. Never expose OpenRouter credentials or call the model at runtime.
- R15. Preserve the existing evidence rules: every metric carries value, method, source, and date; every Live state resolves through deployment data; every control has a real destination.

### Key Flows

- F1. Mouse exploration
  - **Trigger:** Pointer enters a capability planet.
  - **Steps:** Ring flexes and camera eases toward it; its repository moons appear; pointer enters a moon; a transient preview opens; click pins it; visitor follows a case-study, public-scope-correct registry, source, or live action through a safe hover corridor.
  - **Covers:** R2, R3, R4, R13, R16.
- F2. Keyboard exploration
  - **Trigger:** Visitor tabs to the ring’s one roving group stop.
  - **Steps:** Arrow keys and Home/End move between planets; Tab enters the expanded moons; Shift+Tab returns to the group; moon focus opens a transient preview; Enter/Space pins it and focuses its first action; Escape returns one level without trapping Tab.
  - **Covers:** R3, R4, R5, R16.
- F3. Touch exploration
  - **Trigger:** Visitor taps a planet.
  - **Steps:** Moons appear without navigating; visitor taps a moon; a nonmodal bottom-sheet preview pins open; visitor follows an action, uses the visible Close/unpin control, or returns to all groups. Horizontal swipes move to adjacent planets without capturing vertical scroll.
  - **Covers:** R3, R4, R5, R16.
- F4. Static or reduced-motion exploration
  - **Trigger:** JavaScript is unavailable, reduced motion or Save-Data is active, memory is low, or WebGL fails.
  - **Steps:** The server-rendered capability groups and repository links remain visible; native disclosure controls expose the same 36 destinations and a public-scope-correct registry link per group without a canvas. Returning from a dossier restores scroll only and leaves the navigator idle.
  - **Covers:** R5, R13, R16.

### Acceptance Examples

- AE1. With reduced motion enabled and no JavaScript, all seven groups and all 36 listed project links remain reachable. No canvas is mounted.
- AE2. Selecting the private `khan` moon shows its curated name, outcome, “Private source,” local case-study action, and View public work in this capability. No private repository name, source action, or URL appears in the preview, HTML, or RSC payload.
- AE3. Moving directly from Evals & routing to Agents & computer use removes the old group’s moons from the accessibility tree and updates the preview only after the new moon receives focus. No Evals preview remains.
- AE4. If WebGL context is lost while a moon preview is pinned, the grouped fallback returns with the same logical group and preview, and focus moves to the equivalent fallback control.
- AE5. With Save-Data enabled, the homepage uses the static grouped navigator and creates no navigator canvas.
- AE6. The homepage evidence section renders the five current measured records from Orchestral and Argus, including methods and dates. It never labels all four flagships as measured.
- AE7. Escape from a pinned repository preview returns focus to its moon; a second Escape collapses the planet; a third returns to the ring.
- AE8. If GitHub activity fails, Current activity renders the curated-work fallback and an as-of label rather than an empty or invented feed.
- AE9. `/resume` renders the title `Résumé · Luke Kimball`, not a duplicated name.
- AE10. A shared `/projects?group=evals-routing&status=live&q=router` URL restores the same group, status, and search results, including matches in description and outcome.
- AE11. Every moon has a valid local dossier action; the public-scope-correct registry action opens `/projects?group=<capability>`; its filtered public rows equal the group’s public moons; private and site-only entries omit source actions; offline entries omit or honestly disable live actions.
- AE12. At `deviceMemory = 4`, the homepage uses lite navigator quality and a static starfield. At or below 2 GB it creates no navigator canvas; when memory is unavailable it makes the same conservative lite/static choice. No runtime thermal-pressure behavior is claimed.
- AE13. Keyboard focus remains on a moon while the pointer explores another planet. A pinned preview stays open and reachable until outside dismissal or Escape, and no focused control is unmounted by pointer movement.

### Scope Boundaries

**Non-goals**

- No OpenRouter light-mode, purple, Universe clone, personalization, or authentication flow.
- No new top-level Benchmarks route, command palette, live counter, contact form, or CMS.
- No runtime OpenRouter dependency, generated metric, or unverified generated claim.
- No Three.js rewrite of the `/projects` gravity map or `/projects/sphere`; those remain SVG.
- No autoplay tour, scroll-jacking, scroll-scrubbed sections, or autoplaying project video.
- No route or API contract migration beyond the earlier-work creation-date field and the intentional presentation changes listed here.

### Dependencies / Prerequisites

- OpenRouter MCP is registered at user scope for `https://mcp.openrouter.ai/mcp` and OAuth is complete. Before copy-bearing units, verify the pinned model and that MCP tool discovery exposes the authoring-only workflow. Keep credentials outside the repository.
- The pinned copy model is `google/gemini-4-neon`, not the `~google/gemini-neon-latest` alias. Record generation IDs and costs in authoring notes, not in customer-facing copy.
- Before the first copy-bearing unit, inventory which fields are public or explicitly publish-safe. Prompt payloads and generated output stay outside the repository until privacy review. Private-page copy must come from approved curated fields or remain human-authored.
- MCP setup and copy approval are separate checkpoints from implementation. A missing connector blocks only generated-copy approval, not deterministic components, tests, or existing publish-safe copy; it never triggers a provider/model change.
- The existing catalog, deployment checks, activity fixtures, privacy denylist, and Railway deployment remain available.

### Sources / Research

- Repository: `src/app/page.tsx`, `src/components/GravityMap.tsx`, `src/lib/gravity-map.ts`, and `src/data/capability-meta.ts` establish the current hero and seven-group model.
- Repository: `src/components/scene/SceneFrame.tsx`, `OrbitalScene.tsx`, `scene-rig.tsx`, `planets/Planet.tsx`, `planets/Moons.tsx`, and `src/components/scene/orbit-layout.ts` establish the reusable renderer and its project-centric mismatch.
- Repository: `src/lib/planet-spec.ts`, `planet-visual.ts`, `render-capability.ts`, `client-project.ts`, and `github-public-url.ts` establish visual resolution, device gates, and privacy boundaries.
- Repository: `src/app/design-system/tokens.css`, `scripts/check-design-system.mjs`, and the visual suite establish the existing eight tokens and current enforcement gap.
- Repository: `src/app/projects/page.tsx`, `src/app/projects/[slug]/page.tsx`, `src/components/sphere/ProjectSphere.tsx`, and `src/data/resume.ts` establish the route-specific rebuild surface.
- [OpenRouter homepage](https://openrouter.ai/), [Benchmarks](https://openrouter.ai/benchmarks), and [State of AI](https://openrouter.ai/state-of-ai/2026) support dated evidence, methods, and progressive disclosure. The signed-in Universe interface was not inspected; only its public concept informs the non-goal boundary.
- [OpenRouter MCP documentation](https://openrouter.ai/docs/guides/overview/mcp-server) establishes the hosted server, OAuth setup, inference tool, and dedicated short-lived key.
- [Gemini 4 Neon](https://openrouter.ai/google/gemini-4-neon) confirms the pinned model slug, 1,048,576-token context, and current listed pricing. Pricing is an authoring consideration, not a site claim.
- [React Three Fiber events](https://r3f.docs.pmnd.rs/api/events) confirms `eventSource` support for shared DOM/canvas hosts and the need to force raycast updates when a moving camera changes hover targets.
- [React Three Fiber performance guidance](https://r3f.docs.pmnd.rs/advanced/scaling-performance) supports reused geometry/materials, instancing, demand/offscreen rendering, and avoiding unnecessary per-frame React updates.

---

## Planning Contract

### Key Technical Decisions

- KTD1. **Preserve `.landing` but replace its map component.** Keeping the words and grid avoids a generic hero rewrite; replacing `GravityMap variant="landing"` removes the old seven-SVG-control and geometry contracts while allowing the requested interaction.
- KTD2. **Reuse low-level R3F primitives, not the old project-scene composition.** Reuse `SceneFrame`, `Planet`, rings/materials, lighting, capability gates, and pure orbit math. Build a new `CapabilityScene` because `OrbitalScene` accepts `EnrichedProject[]` and `Moons` models stack/live labels, not repositories. `(session-settled: user-approved — chosen over a new renderer or wrapping the old scene: the primitives are sound, but the old composition and moon semantics are wrong.)`
- KTD3. **Introduce a strict server-built capability DTO and a separate `SceneBodyVisual`.** The server groups ranked listed projects by `capability`. Repository records contain only group id/label/count, publish-safe local slug/display name/outcome/tagline, local href, private flag, safe public actions, and whitelisted visual primitives. Private records use the curated local slug and display name, never a source repository identifier. The builder is `server-only`; client modules import type-only contracts and pure interaction code. Closed schemas validate the DTO and the narrower `SceneBodyVisual`, which excludes legacy `moons`, URLs, and raw labels. It never spreads `EnrichedProject`, wraps `OrbitalScene`’s project input, or uses fail-open `toClientProject()` redaction. Source actions require `publicGithubUrl()` and private/site-only entries omit them; live actions require `isProjectLive()` and `projectLiveHref()`. Private action arrays contain exactly the local dossier action even if curated `planetVisual.moons` include public-looking hrefs.
- KTD4. **Make DOM markers the interactive and accessible authority.** The canvas is decorative and `aria-hidden`; actual buttons and links drive the same focus state that positions canvas bodies. R3F raycasting is visual-only and cannot dispatch reducer intents. Group controls use `aria-expanded`/`aria-controls`; terminal destinations are real links.
- KTD5. **Use one host-owned lifecycle/state model and one transform/motion clock.** Independent channels track pointer group, focus group, pointer/focus moon, pinned preview, scene status, modality, and motion-paused state; a documented derivation produces the visible group/preview. Pointer movement cannot unmount a focused node, dismiss a pinned preview, or steal DOM focus. Pointer leave preserves keyboard focus and pinned state. Previews remain open while pointer/focus moves between moon and preview; no close timeout is required. `CapabilityOrbit` owns SSR/fallback lifecycle and `SceneFrame` only reports renderer status. Stable group/repository/preview focus keys transfer across hydration, first frame, context loss, and fallback restoration; the inactive tree is `hidden` and `inert`. One R3F rig owns camera, ring, planet, moon, and marker transforms, subsuming independent `CameraDrift` behavior. One pausable clock drives autonomous motion while user-driven camera transitions continue. Replace selector polling in `FitScale` with registered marker refs/`ResizeObserver` or a pure layout contract. Per-frame transforms stay in R3F refs, not React state.
- KTD6. **Use the navigator as the primary WebGL context and the starfield as expendable.** A shared scene couples the fixed background to the scrolling hero; two contexts duplicate resources but preserve isolation. Keep two only when memory is known and capable. Save-Data, reduced motion, or `deviceMemory <= 2` creates no navigator canvas. Known memory above 2 GB through 4 GB, and unavailable `deviceMemory`, uses lite navigator quality with the static starfield. The starfield is therefore static whenever the navigator is lite or absent. Do not claim a runtime thermal-pressure coordinator or quality-upgrade ladder: this app has no reliable cross-scene thermal signal, and scene-local frame health remains independent. Context loss restores the grouped fallback without losing logical state.
- KTD7. **Migrate the whole type system before route restyling.** The eight existing token names remain. First mechanically migrate every raw size while the current guard stays green; then enable the expanded rejection in a separate green commit. No legacy allowlist is introduced. Print remaps those roles rather than adding token names, and share images use the same role values through shared constants.
- KTD8. **Treat privacy as a serialization and publication invariant.** The whitelist DTO is constructed on the server, and tests inspect exact recursive keys, serialized output, APIs, fixtures, and built assets. Public source/live actions pass the existing URL gates; private entries get only local dossier actions and reviewed curated showcase fields, with no repository activity, README, or runtime SHOWCASE.md. The same policy applies to all nine private fixtures and to analytics attributes.
- KTD9. **Preserve the two existing SVG explorers.** `/projects` keeps `GravityMap` and its event protocol; `/projects/sphere` keeps `ProjectSphere`. The new R3F scene belongs to the homepage, avoiding duplicate implementations and unnecessary route risk.
- KTD10. **Use Neon only in an approved authoring workflow.** Connect OpenRouter MCP before copy work, pin `google/gemini-4-neon`, and treat output as draft copy. Only public or explicitly publish-safe curated fields enter prompts. Private-page copy comes from approved publish-safe fields or remains local/human-authored; never send private identifiers, code, or internal notes. Run generated text through privacy checks and human source/privacy review. This adds no in-product agent action, runtime tool, or approval surface.

### Alternative Approaches Considered

| Alternative | Benefit | Why not selected |
|---|---|---|
| Keep the landing `GravityMap` | Smallest diff and existing tests | Does not deliver the requested Three.js planet zoom and repository-moon interaction |
| One shared canvas for starfield and navigator | One WebGL context and one frame loop | Couples a fixed full-page background to a scrolling hero, complicates failure isolation, and creates scissor/view coupling; two bounded contexts preserve independent lifecycles |
| Live navigator plus static star plate on every device | Lowest memory and simplest fallback | Viable and required for Save-Data, low or unknown memory, and reduced motion, but discards ambient background motion on capable devices; use it for conservative tiers rather than the universal baseline |
| Shared runtime thermal-pressure coordinator | Automatic quality ordering across both scenes | This app has no reliable cross-scene thermal signal; a coordinator would add speculative state and untestable claims. Use deterministic startup memory/software tiers and scene-local failure handling |
| Canvas-only raycast interaction | Direct 3D hit testing | Weak keyboard/touch parity and unnecessary risk of visual/DOM target drift; DOM markers stay authoritative and raycasts are visual-only |
| Wrap `OrbitalScene` with its existing input | Fastest apparent reuse | Preserves project-centric planets and stack/live moon semantics; only low-level primitives are reusable |
| Pass `EnrichedProject` or `toClientProject()` output into the scene | Fastest reuse of orphaned components | Exposes private repository and release fields through fail-open spread/redaction; a strict server-only whitelist DTO is required |
| Migrate type sizes with a shrinking allowlist | Smaller first commit | Leaves two type systems and permits new raw sizes during the rebuild; migrate fully, then enable rejection without an allowlist |
| Call Neon at runtime for page copy | Fresh copy without authoring work | Adds cost, latency, failure states, credential handling, and unverifiable customer-facing claims for no user benefit |
| Send private repository material to the authoring model | More context for generated copy | Violates the publication boundary; only approved public or publish-safe curated fields may leave the repository |

### High-Level Technical Design

These sketches show ownership, state, and data flow. They are directional rather than implementation code; exact visual constants and CSS boundaries remain implementation choices.

**Runtime topology**

```mermaid
flowchart TB
  A[Server page reads ranked listed projects] --> B[Strict server-only capability DTO builder]
  B --> C[CapabilityOrbit lifecycle and client boundary]
  C --> D[Independent pointer, focus, pin, scene, and motion channels]
  C --> E[One server-rendered grouped fallback tree]
  D --> F[SceneFrame renderer and status reporter]
  F --> G[CapabilityScene planets and repository moons]
  F --> H[Single camera, ring, body, and marker rig]
  D --> I[DOM planet and moon markers]
  D --> J[Repository preview]
  F --> K[First-frame, timeout, loss, and error status]
  K --> C
  C --> E
```

**Interaction state**

```mermaid
stateDiagram-v2
  [*] --> Ring
  Ring --> Planet: hover or focus planet
  Planet --> Ring: leave with no focus or Escape
  Planet --> Planet: focus adjacent planet
  Planet --> TransientPreview: hover or focus moon
  TransientPreview --> TransientPreview: focus another moon
  TransientPreview --> PinnedPreview: click, tap, Enter, or Space
  PinnedPreview --> TransientPreview: Escape, Close, or unpin restores moon focus
  TransientPreview --> Planet: pointer leave without focus or Escape collapses planet
  PinnedPreview --> Planet: outside dismissal closes preview
  PinnedPreview --> PinnedPreview: pointer explores elsewhere; pin persists
  Planet --> Ring: third Escape returns to ring
  Planet --> Ring: tap all groups
  note right of TransientPreview
    Focus and pinned channels are independent.
    Pointer motion never steals DOM focus.
  end note
```

**Capability and failure gates**

```mermaid
flowchart TB
  A[Server renders one grouped fallback tree] --> B{Reduced motion, Save-Data, or memory at or below 2 GB?}
  B -->|Yes| Z[Static grouped navigator]
  B -->|No| C{WebGL available?}
  C -->|No| Z
  C -->|Yes| D{Known memory above 4 GB?}
  D -->|No, including unknown memory| L[Lite navigator plus static starfield]
  D -->|Yes| N[Full navigator plus live starfield]
  L --> E{First frame succeeds within host timeout?}
  N --> E
  E -->|No| Z
  E -->|Yes| F[Live navigator and DOM markers]
  F --> G{Context lost or scene error?}
  G -->|Yes| Z
  G -->|No| F
  F --> H{Motion paused or offscreen?}
  H -->|Yes| I[Hold autonomous transforms; user-driven zoom remains available]
  H -->|No| F
```

**Route/device canvas matrix**

| Condition | Background | Navigator | Required navigator content |
|---|---|---|---|
| `/` capable GPU | One scoped `.cosmic-bg` canvas | One scoped foreground canvas; navigator is primary | DOM group, moon, preview, and action controls |
| `/` software GL | Static star plate | Lite navigator, or static if measured unacceptable | Same hierarchy and actions |
| Reduced motion | Static plate | Static, zero canvas | Same hierarchy without zoom animation |
| No WebGL or context-creation error | Static plate | Static | Same hierarchy and actions |
| Save-Data or device memory at or below 2 GB | Static plate | Static through `shouldSkipScene()` | Same hierarchy and actions |
| Device memory above 2 GB through 4 GB | Static plate | Lite navigator | Same hierarchy and actions |
| `deviceMemory` unavailable | Static plate | Lite navigator; do not infer capable memory | Same hierarchy and actions |
| Context loss or render error | Static plate | Static fallback | Preserve logical group/preview and restore equivalent focus |
| Any non-home route | Existing route policy | No homepage navigator | No extra global canvas |

**Pointer-to-frame synchronization**

```mermaid
sequenceDiagram
  participant U as Visitor
  participant M as DOM marker
  participant R as Interaction reducer
  participant S as R3F frame loop
  participant P as Preview
  U->>M: Hover, focus, tap, pin, or swipe
  M->>R: DOM-only pointer, focus, pin, and motion intents
  R->>R: Derive visible group and preview from independent channels
  R->>S: Active planet, moon, and pin targets
  S->>S: One rig damps camera, ring, bodies, and anchors
  S->>M: Html markers inherit the same anchor transforms
  R->>P: Selected repository and stable focus key
  P->>U: Real case-study and public actions
```

**Type-system enforcement**

```mermaid
flowchart TB
  A[Eight role values in tokens and shared constants] --> B[Components use role references only]
  B --> C[Design guard scans CSS, TSX, and scripts]
  C --> D{Raw size, extra family, or extra role?}
  D -->|Yes| E[Lint fails]
  D -->|No| F[Unit, build, and visual gates]
```

### Assumptions

- The baseline catalog has 73 curated entries, but only 36 are listed projects: 27 public and nine private-source. Components and `era: "earlier"` entries are not moons. Implementation must derive counts from the catalog rather than freeze these numbers.
- The baseline moon distribution is four to six per group, including all four pinned leads. `GravityCentre.members` contains only 32 non-pinned projects and is not a valid moon source.
- “Hero” means the words and composition, not the current landing SVG implementation. The `/projects` map and sphere remain SVG.

| Capability | Total moons | Private | Pinned lead included |
|---|---:|---:|---|
| Evals & routing | 4 | 0 | Orchestral, Argus |
| Retrieval & memory | 5 | 0 | Kurultai |
| Agents & computer use | 6 | 1 | None |
| Desktop & dev tools | 6 | 1 | None |
| Platforms & web | 5 | 2 | Tallyline |
| Mobile apps | 4 | 3 | None |
| Hardware, sim & infra | 6 | 2 | None |
| **Total** | **36** | **9** | **4** |

- All eight size roles may be used by appropriate roles; a page does not need to use every role. Print may remap the same roles to print units.
- Copy generation may begin only after OpenRouter MCP authorization. If it is unavailable, stop generated-copy approval rather than silently switching models; deterministic implementation and tests may continue with existing publish-safe copy.
- Existing brand colors, square geometry, deployment checks, and public/private display rules remain valid.

### Implementation Constraints

- Do not import server-only catalog or GitHub modules into client components.
- Do not add a second `requestAnimationFrame` loop for the navigator. R3F owns scene animation; `SceneFrame` controls visibility and lifecycle.
- Do not mount all repository moons as focusable DOM at once. Only the active planet’s moons enter the accessibility tree.
- Do not let camera motion move visible planets away from their DOM hit targets. Planet transfer requires direct entry into another hit region, never pointer proximity alone.
- Do not persist expansion or pinned-preview state across route visits. Restore scroll only.
- Do not update screenshot baselines to hide a regression. Baselines change only after deliberate layout review.
- Use native disclosure and links for the static path so it works without JavaScript.
- Copy-bearing units U5, U9, U10, U14, and U15 use the approved Neon workflow only for new prose, with publish-safe inputs and human source/privacy review. Existing labels, repository facts, and metrics stay source-derived.

### Deferred to Implementation

- Exact damping, camera offset, and flex constants within the behavior and bounds in U12, tuned against the real stage dimensions.
- Final customer-facing copy after Neon drafting, source verification, and Luke’s review.
- Exact CSS Module boundaries when a route’s legacy selectors are removed.

---

## Output Structure

```text
src/
  components/
    capability-orbit/
      CapabilityOrbit.tsx
      CapabilityScene.tsx
      CapabilityMarkers.tsx
      RepositoryPreview.tsx
      CapabilityFallback.tsx
      orbit-interaction.ts
      capability-orbit.module.css
      *.test.ts(x)
    design/
      ProjectRow.tsx
      EvidenceTable.tsx
      ActivityLedger.tsx
      ContactClose.tsx
  lib/
    capability-orbit.ts
    capability-orbit.test.ts
    render-capability.ts
    render-capability.test.ts
    sync.ts
    sync.test.ts
    type-scale.ts
scripts/
  check-design-system.mjs
  check-design-system.test.mjs
  check-route-contract.mjs
  check-route-contract.test.mjs
tests/
  fixtures/
    route-contract.json
    analytics-migration.json
  visual/
    navigator.spec.ts
```

---

## Implementation Units

### Unit Index

| U-ID | Title | Primary files | Depends on |
|---|---|---|---|
| U1 | Enforce the type system | `tokens.css`, design guard, global styles | None |
| U16 | Capture route and analytics contracts | baseline route/control fixtures and checker | None |
| U2 | Rebuild shared primitives and shell | `src/components/design/`, Header, Footer | U1, U16 |
| U3 | Build orbit DTO and interaction model | `src/lib/capability-orbit.ts`, `orbit-interaction.ts` | None |
| U6 | Migrate earlier-work creation dates | catalog schema, GraphQL sync, projections | None |
| U7 | Enforce private publication boundary | private page, activity API, repository API, and SHOWCASE gating | None |
| U4 | Characterize and prepare low-level scene primitives | scene primitives, render-capability and cosmos-mode gates | U1, U3 |
| U12 | Build capability orbit host and preview | `capability-orbit/`, markers, reducer, preview | U3, U4 |
| U13 | Integrate navigator into hero | landing map replacement, hero visual tests | U2, U12, U16 |
| U5 | Rebuild homepage content | `src/app/page.tsx`, ActivityLedger, TransmissionClose | U2, U13 |
| U14 | Rebuild work registry | `/projects`, FilterBar, SVG map, search | U2, U6 |
| U15 | Restyle project dossiers | `/projects/[slug]`, dossier components, OG | U2, U7 |
| U8 | Improve capability sphere | `/projects/sphere`, ProjectSphere | U2 |
| U9 | Rebuild About and Hire | `/about`, `/hire`, contributions | U2 |
| U10 | Rebuild Résumé and formats | `/resume`, JSON, Markdown, PDF | U1, U2 |
| U11 | Close states, routes, and release gates | utility states, CI, full verification | U5-U10, U12-U16 |

### U1. Enforce the Type System

**Goal:** Make two font families and eight size roles a mechanical invariant before the visual rebuild.

**Requirements:** R12.

**Dependencies:** None.

**Files:**
- `src/app/design-system/tokens.css`
- `src/app/design-system/layout.css`
- `src/app/design-system/primitives.css`
- `src/app/globals.css`
- `src/components/**/*.module.css`
- `src/lib/type-scale.ts`
- `src/app/global-error.tsx`
- `src/app/projects/[slug]/opengraph-image.tsx`
- `scripts/export-resume-pdf.mjs`
- `scripts/check-design-system.mjs`
- `scripts/check-design-system.test.mjs`
- `tests/visual/portfolio.spec.ts`

**Approach:** Keep `--text-xs` through `--text-hero` as the only size roles. Use two green commits: first mechanically migrate every production raw size to those roles or `inherit`, moving responsive clamps into token reassignment while the existing guard remains green; then add the expanded guard and negative fixtures. Use Archivo for display/body and JetBrains Mono for metadata, with system fallbacks confined to token stacks. Add shared constants for inline share-image and self-contained error surfaces. Reject raw CSS/TS `font-size`, arbitrary Tailwind sizes, extra size tokens, new font loading, and raw `font-family` outside tokens. Include SVG text; print remaps the same roles. Exclude test fixtures only. Review every route’s visual baseline after the mechanical migration; do not bulk-accept snapshots.

**Patterns to follow:** Existing token references in `tokens.css` and the declaration-walking style of `scripts/check-design-system.mjs`.

**Test scenarios:**
- A CSS fixture with `font-size: 13px` fails the guard; `var(--text-sm)` passes.
- A TSX fixture with numeric `fontSize: 13` fails; the shared constant and token-reference forms pass.
- A ninth `--text-*` token, a new `next/font` import, or `text-[13px]` fails.
- SVG text using a role token passes; an 11px SVG label fails.
- `global-error.tsx` uses the approved family and shared size roles, with no Space Grotesk or other third family.
- Form controls inherit the approved family and size rather than introducing browser-specific type.
- The production token file contains exactly the eight approved role names and no legacy raw-size allowlist.
- Existing meaningful HTML text computes to at least 12px at mobile and desktop widths.

**Verification:** Lint fails on each negative fixture, all existing routes render with the migrated scale, and reviewed visual baselines show no unintended overflow or clipped labels.

### U16. Capture Route and Analytics Contracts

**Goal:** Record the preservation contract before any presentation unit can remove a route or control.

**Requirements:** R11, R15.

**Dependencies:** None.

**Files:**
- `tests/fixtures/route-contract.json`
- `tests/fixtures/analytics-migration.json`
- `scripts/check-route-contract.mjs`
- `scripts/check-route-contract.test.mjs`
- `docs/analytics.md`

**Approach:** Inventory the current application from source and verified local production-build responses. Include linked and unlinked HTML routes, machine/API endpoints, canonicals, metadata, OG images, redirects, aliases, sitemap/robots/`llms.txt`, and required anchors. Record expected status and content type independently of `scripts/site-map.mjs` reachability. Review and commit the fixture before U13 changes the homepage.

Create a control-level analytics migration table for every surviving, renamed, or retired control. Include `gravity-group` and `gravity-lead-open` successors, the new group/moon/preview events, the navigator’s group-filtered `/projects` destination, and the unchanged `/projects` event protocol. Mark intentional removals explicitly; never treat an unreachable control as proof that its contract may disappear.

**Patterns to follow:** Existing route inventory, redirect/security specs, and `docs/analytics.md` naming.

**Test scenarios:**
- The fixture covers unlinked machine/API routes and anchor-only destinations that a homepage link traversal would miss.
- Every baseline entry records expected status and content type; canonical, metadata, OG, and anchor assertions exist where applicable.
- Every retired or renamed control has an explicit analytics successor or approved removal, and equivalent `/projects` controls retain exact names and payload meaning.
- The checker fails when a fixture route loses its contract, not merely when a page disappears from the sitemap.

**Verification:** The reviewed baseline and checker pass against the pre-rebuild application and are ready to compare against every later phase.

### U2. Rebuild Shared Primitives and Shell

**Goal:** Establish one presentation vocabulary for every rebuilt route.

**Requirements:** R11, R12, R15.

**Dependencies:** U1, U16.

**Files:**
- `src/components/design/SectionHeading.tsx`
- `src/components/design/PageShell.tsx`
- `src/components/design/ActionRow.tsx`
- `src/components/design/EvidencePanel.tsx`
- `src/components/design/MetricRow.tsx`
- `src/components/design/StatusMark.tsx`
- `src/components/design/ProjectRow.tsx`
- `src/components/design/EvidenceTable.tsx`
- `src/components/design/ActivityLedger.tsx`
- `src/components/design/ActivityLedger.test.tsx`
- `src/components/design/ContactClose.tsx`
- `src/components/design/index.ts`
- `src/components/design/design-primitives.test.tsx`
- `src/components/Header.tsx`
- `src/components/Header.test.tsx`
- `src/components/Footer.tsx`
- `src/components/Footer.test.tsx`
- `src/data/site-nav.ts`
- `src/app/design-system/primitives.css`
- `tests/visual/portfolio.spec.ts`

**Approach:** Extend existing primitives instead of creating a parallel library. `ProjectRow` carries rank, outcome, capability, real status, optional evidence, and destination. `EvidenceTable` wraps `MetricRow` records in valid `<dl>` semantics and exposes method/source/date disclosures; `DossierEvidence` delegates to it in U15. `ActivityLedger` renders at most five real events plus fallback state and replaces `SignalGlance` in U5. `ContactClose` is introduced here. U5 migrates the homepage and U9 migrates About and Hire before removing `TransmissionClose`; no duplicate close primitive remains after U9. Remove decorative metadata defaults from headings. Rebuild header navigation as Work, About, Résumé, Contact while preserving active matching, `/hire` contact semantics, mobile behavior, and 44px targets. Update the old header visual assertions in this unit. Rebuild the footer around email, work, résumé, identity links, and machine formats. Add Escape-to-close and focus return for the mobile menu.

**Patterns to follow:** Existing SSR semantics in `src/components/design/design-primitives.test.tsx`; current Header/Footer route and mobile behavior.

**Test scenarios:**
- A project with no measurement renders no evidence placeholder or “N/A” row; measured rows use valid `<dl>` structure.
- ActivityLedger renders five rows at most and its curated fallback; the old eight-row SignalGlance contract is retired in U5.
- A private project renders “Private source” and a local dossier link, never a repository action.
- Header active state works for nested project routes and `/hire#contact`.
- Mobile menu closes on Escape and returns focus to its toggle.
- Footer HTML, JSON, Markdown, PDF, and `llms.txt` links resolve.
- Primitive SSR preserves heading order, list/table semantics, and visible focus.

**Verification:** Shared primitives render all route variants without fake controls, and header/footer keyboard and mobile tests pass.

### U3. Build the Orbit DTO and Interaction Model

**Goal:** Make the data hierarchy, privacy boundary, and interaction transitions deterministic before rendering.

**Requirements:** R2, R3, R4, R5, R13, R16.

**Dependencies:** None.

**Files:**
- `src/lib/capability-orbit.ts`
- `src/lib/capability-orbit.test.ts`
- `src/components/capability-orbit/orbit-interaction.ts`
- `src/components/capability-orbit/orbit-interaction.test.ts`
- `src/data/capability-meta.test.ts`
- `src/lib/client-boundary.test.ts`

**Approach:** Build the DTO from `rankProjects()` plus `CAPABILITY_IDS`, preserving rank and deriving pinned flags from `RANKING_PINS`. Do not use `buildGravityMap().members` or `capabilityGroups()` as moon sources: the former removes pinned leads and the latter applies lead/`LAST_IN_GROUP` presentation rules. Group records contain id, label, short label, description, count, repository moons, public moon count, and a public-scope-correct registry label/href derived from whether private moons exist. Repository records contain only KTD3 fields; `SceneBodyVisual` contains only visual primitives and no legacy moons, URLs, or labels. Mark the builder `server-only`, validate closed/strict schemas, and reject unknown keys. Derive local hrefs and safe public actions through existing gates; private action arrays contain only the local dossier action even when curated visual moons carry hrefs.

Use independent reducer channels for pointer group, focus group, pointer moon, focus moon, pinned preview, scene status, modality, and motion-paused state. Derive the visible group/preview with this precedence: a pinned preview keeps its moon visible; otherwise focus moon/group wins over pointer; pointer controls only the transient preview when no focus target exists. Pointer leave clears pointer state but preserves focus and pinned state. Moving between moon and preview keeps both open without a close timeout. Pointer movement never moves DOM focus or unmounts the focused control. R3F raycasts never dispatch reducer intents. Implement pin/unpin/outside dismissal, swipe, back, Escape, pause, modality changes, scene failure, and stable focus-key restoration.

**Patterns to follow:** Whitelist serializers `toGravityInput()` and `toSphereProjects()` only as serialization examples; grouped DOM parity in `ProjectSphere`.

**Test scenarios:**
- All seven groups are present and every listed project appears exactly once, with baseline group counts 4/5/6/6/5/4/6 and all four pinned leads; components and earlier work are excluded.
- Empty or unknown capabilities are rejected rather than silently creating an eighth planet.
- Closed-schema validation rejects extra keys at every depth. Serialized output for all nine private fixtures has exact recursive keys and no repository name, owner, GitHub URL, release object, or private moon identity.
- Every moon has a valid dossier href and public-scope-correct registry href; groups with private moons use the public-work label, private/site-only source actions are absent, and live actions follow deployment state. A curated private visual moon with a public-looking href cannot add a private source action.
- Close/unpin is an explicit reducer transition that preserves the invoking moon’s stable focus key.
- Hovering an adjacent planet replaces pointer group and clears stale pointer preview state without changing keyboard focus or a pinned preview.
- Focus and pointer disagreement preserves the focused control; pointer leave cannot unmount it.
- Hover opens a transient preview; click/tap/Enter/Space pins it; outside dismissal unpins without navigating accidentally.
- Hovering another planet does not dismiss a pinned preview; moving between its moon and preview keeps it open without timeout dependence.
- Escape unwinds pinned preview to moon to planet to ring, while focus remains on the correct stable focus key.
- Touch swipe ignores vertical-dominant gestures and does not prevent page scrolling.
- Pause toggles autonomous motion without disabling user-driven camera transitions.
- Context loss and reduced-motion changes preserve logical group/preview state and restore equivalent fallback focus.

**Verification:** Unit tests cover all transitions and DTO serialization; client-boundary tests prove no server-only import enters the navigator.

### U6. Migrate Earlier-Work Creation Dates Through Sync

**Goal:** Give earlier work a durable repository creation date without letting the next catalog sync erase it.

**Requirements:** R7, R15.

**Dependencies:** None.

**Files:**
- `src/data/catalog/schema.ts`
- `src/data/catalog/catalog.test.ts`
- `src/data/projects.ts`
- `src/data/projects.test.ts`
- `src/lib/types.ts`
- `src/lib/sync.ts`
- `src/lib/sync.test.ts`
- `src/data/catalog/ai-debate-arena.json`
- `src/data/catalog/chronicle-weaver.json`
- `src/data/catalog/collaborative-essay.json`
- `src/data/catalog/crucible.json`
- `src/data/catalog/etl-pipeline.json`
- `src/data/catalog/finance-frenzy.json`
- `src/data/catalog/quiz-the-best.json`

**Approach:** Add `github.createdAt` to `githubSchema`, `REPOS_QUERY`, `RepoNode`, `nodeToGithub()`, and the bot-owned key/render path used by `renderEntryWithGithub()`. Normalize GraphQL’s timestamp explicitly to `YYYY-MM-DD` before validation. Map the source to `ProjectConfig.repoCreatedAt` in `src/data/projects.ts` and derive the display year in UTC. Do not create a human-owned duplicate date field.

Resolve each repository’s canonical GitHub identity before seeding: store its `node_id` and exact canonical `repoName`. The seven entries currently lack `node_id`, and `collaborative-essay` and `etl-pipeline` have case-mismatched names; case-sensitive name fallback can otherwise mark them stale without updating. Use these verified creation dates: [ai-debate-arena](https://github.com/duketopceo/ai-debate-arena) `2026-04-30`, [chronicle-weaver](https://github.com/duketopceo/rork-chronicle-weaver) `2025-05-31`, [collaborative-essay](https://github.com/duketopceo/collaborative-essay) `2026-01-30`, [crucible](https://github.com/duketopceo/crucible) `2026-08-30`, [etl-pipeline](https://github.com/duketopceo/etl-pipeline) `2025-08-27`, [finance-frenzy](https://github.com/duketopceo/FinanceFrenzy) `2025-10-28`, and [quiz-the-best](https://github.com/duketopceo/QuizTheBest) `2025-11-09`. Keep the dates in bot-owned GitHub data and prove an unchanged sync actually matches and preserves them.

**Patterns to follow:** Existing catalog schema ownership, GraphQL normalization, and sync round-trip fixtures.

**Test scenarios:**
- GraphQL timestamps normalize to the intended UTC date, including a boundary value that would change date in a local timezone.
- All seven records validate and expose the expected `repoCreatedAt` year, including Crucible as 2026.
- All seven entries have canonical `node_id` and exact `repoName`; sync matches every entry, reports none as stale or a new candidate, and preserves seeded dates.
- A seeded creation date survives an unchanged sync for every one of the seven entries; a changed upstream creation date updates deliberately rather than leaving a stale file.
- A missing upstream value does not invent a year.
- `renderEntryWithGithub()` retains `github.createdAt` rather than writing null or dropping the key.

**Verification:** Schema, projection, and sync tests pass; a subsequent unchanged sync cannot erase earlier-work years.

### U7. Enforce the Private Publication Boundary

**Goal:** Remove private repository activity and runtime documentation from public output before restyling the pages.

**Requirements:** R8, R11, R13, R15.

**Dependencies:** None.

**Files:**
- `src/app/projects/[slug]/page.tsx`
- `src/app/api/activity/route.ts`
- `src/app/api/activity/route.test.ts`
- `src/app/api/activity/[slug]/route.ts`
- `src/app/api/activity/[slug]/route.test.ts`
- `src/app/api/repos/route.ts`
- `src/app/api/repos/route.test.ts`
- `src/lib/github-activity.ts`
- `src/lib/github-activity.test.ts`
- `src/lib/github.ts`
- `src/components/dossier/DossierActivityTimeline.tsx`
- `src/components/dossier/DossierBody.tsx`
- `src/components/dossier/dossier-mode.test.tsx`
- `tests/visual/security.spec.ts`

**Approach:** Change private-data gating at the data boundary, not only in presentation. Private entries must not call `getProjectActivityTimeline()`, render `DossierActivityTimeline`, fetch/render a README, or expose stars, repository activity, repository URLs, unavailable-demo controls, or source actions. Preserve approved curated `showcase` fields, “Private source,” local evidence, and contact.

Remove the runtime `fetchShowcaseMd()` call and `showcaseMd` rendering path for private entries. Unreviewed repository markdown must not become public through revalidation. Remove `fetchShowcaseMd()` when no callers remain and update the SHOWCASE sentinel tests.

Make `getProjectActivityTimeline()` return an empty private-safe payload for every private slug before any GitHub call; this is defense in depth for pages and APIs. Filter private featured targets in `getHomepageActivityShowcase()` before GitHub calls so `/api/activity` cannot expose private counts, timing, or scrubbed metadata. `/api/activity/[slug]` retains its 200/content-type contract with a private-safe empty payload. `/api/repos` omits private entries and their stars, forks, issues, and update metadata. Public route status/content-type contracts remain intact.

Invert the existing `dossier-mode.test.tsx` expectation that currently requires “GitHub activity” for a private entry without a hand-written showcase. Update the private fixture test that currently expects review items so private activity is empty. Keep existing `security.spec.ts` private-URL checks and `check:privacy:built` identifier scans; add the missing no-activity/no-README, SHOWCASE, API-payload, and HTML/RSC assertions.

**Patterns to follow:** Existing private display gates, `publicGithubUrl()`, privacy denylist, and publish-safe showcase fields.

**Test scenarios:**
- A private entry without a hand-written showcase renders no “GitHub activity,” timeline, README, SHOWCASE.md, source link, or repository metadata; the old expectation is explicitly inverted.
- The SHOWCASE.md sentinel is neither fetched nor rendered for any private entry, including after revalidation; runtime private repository markdown has no rendering path.
- All nine private entries follow the same no-activity/no-README policy while retaining curated publish-safe content.
- Private HTML and RSC payloads contain no private repository identifier or URL; existing security and built-output scans continue to pass.
- `/api/activity` and `/api/repos` omit private activity and repository metadata; `/api/activity/<private-slug>` returns a private-safe empty payload with the expected 200 status and content type.
- Calling `getProjectActivityTimeline()` for any private fixture returns zero items/days before any GitHub fetch, including fixture mode.
- Public entries retain their current activity and sanitized documentation behavior.
- A private visual-moon action cannot widen the page’s source-action policy.

**Verification:** Private page/API tests pass independently of the restyle, and source, fixture, and built-output privacy gates show no regression.

### U4. Characterize and Prepare Low-Level Scene Primitives

**Goal:** Characterize the dormant scene and prepare reusable primitives for a new capability scene without changing the homepage.

**Requirements:** R2, R3, R4, R5.

**Dependencies:** U1, U3.

**Files:**
- `src/components/scene/OrbitalScene.tsx`
- `src/components/scene/OrbitalScene.test.tsx`
- `src/components/scene/SceneFrame.tsx`
- `src/components/scene/SceneFrame.test.tsx`
- `src/components/scene/scene-rig.tsx`
- `src/components/scene/scene-rig.test.tsx`
- `src/components/scene/orbit-layout.ts`
- `src/components/scene/orbit-layout.test.ts`
- `src/components/scene/planets/Moons.tsx`
- `src/components/scene/planets/Moons.test.tsx`
- `src/lib/render-capability.ts`
- `src/lib/render-capability.test.ts`
- `src/lib/cosmos-mode.ts`
- `src/lib/cosmos-mode.test.ts`

**Approach:** Characterize `OrbitalScene` and `Moons` as references only; do not modify, import, or wrap their project-centric composition. `OrbitalScene` currently consumes `EnrichedProject[]`, and `Moons` renders stack/live labels rather than repositories. Following KTD2, prepare the reusable low-level primitives: `SceneFrame`, `Planet`, ring materials, lighting, shared sphere geometry, capability gates, and pure orbit math. Generalize `FitScale` away from `.planet-node` selectors. The new `CapabilityScene` in U12 consumes these primitives and U3’s strict DTO without restoring legacy scene inputs. Keep this unit off the homepage so existing landing tests remain green.

Add `shouldSkipScene()` to the existing render-capability module. It owns Save-Data, `deviceMemory <= 2`, unavailable WebGL, and the host-managed first-frame timeout. Update `pickCosmosMode()` in the existing cosmos-mode module: known memory above 2 GB through 4 GB, or unavailable `deviceMemory`, selects lite navigator quality with a static starfield, not a skipped navigator. Only known capable memory may keep the live starfield and full navigator quality. There is no runtime quality-upgrade or thermal-pressure coordinator in this rebuild; this app has no reliable cross-scene thermal signal. Existing scene-local frame health and failure handling remain independent. `SceneFrame` continues to report reduced motion, visibility/offscreen pause, context loss, render errors, and first-frame readiness, but never renders a second fallback tree. The host supplies the timeout and fallback decision. Reduced-motion, Save-Data, and at-or-below-2 GB paths never create the navigator canvas.

**Execution note:** Write characterization tests first; then change one renderer interface at a time behind its tests.

**Patterns to follow:** `SceneFrame` lifecycle, existing `render-capability` gates, reused Three.js resources, and deterministic orbit math.

**Test scenarios:**
- Legacy scene behavior is characterized, but `OrbitalScene`, `EnrichedProject`, and legacy stack/live `Moons` are not dependencies of the new capability composition.
- Only active-group repository moons render through the new DTO, never catalog stack/live labels.
- Planet scale, camera distance, ring flex, and moon transforms read the same damped targets.
- Save-Data, memory at or below 2 GB, unavailable WebGL, reduced motion, and first-frame timeout select the no-canvas fallback.
- Known memory above 2 GB through 4 GB, and unavailable `deviceMemory`, select lite navigator quality with a static starfield. Known capable memory may select full/live.
- `pickCosmosMode()` returns the static starfield for the lite navigator tier; no thermal-pressure coordinator or runtime quality upgrade is claimed.
- Context loss and restore preserve the host’s logical state; first-frame readiness does not fire for an empty or failed scene.
- Shared geometries/materials are reused and continuous motion creates no per-frame React updates.

**Verification:** Scene and capability-gate tests pass while the existing homepage remains unchanged and green.

### U12. Build the Capability Orbit Host and Preview

**Goal:** Build the accessible DOM authority and repository preview around the adapted scene.

**Requirements:** R2, R3, R4, R5, R13, R16.

**Dependencies:** U3, U4.

**Files:**
- `src/components/capability-orbit/CapabilityOrbit.tsx`
- `src/components/capability-orbit/CapabilityScene.tsx`
- `src/components/capability-orbit/CapabilityMarkers.tsx`
- `src/components/capability-orbit/RepositoryPreview.tsx`
- `src/components/capability-orbit/CapabilityFallback.tsx`
- `src/components/capability-orbit/capability-orbit.module.css`
- `src/components/capability-orbit/CapabilityOrbit.test.tsx`
- `src/components/capability-orbit/CapabilityScene.test.tsx`
- `tests/visual/navigator.spec.ts`
- `docs/planets.md`

**Approach:** Compose the new `CapabilityScene` required by KTD2 directly from U4’s low-level primitives and U3’s strict DTO. Do not import or wrap `OrbitalScene`, `EnrichedProject`, or legacy stack/live `Moons`. Add markers, reducer, preview, and one server-rendered fallback tree without mounting it on the homepage. `CapabilityOrbit` owns lifecycle and fallback; `SceneFrame` reports renderer status only. Stable group, repository, and preview focus keys transfer across hydration, first frame, context loss, and fallback restoration; the inactive tree is `hidden` and `inert`. The canvas is decorative and `aria-hidden`; DOM markers are the sole interaction-event source. One R3F rig owns camera, ring, planet, moon, and marker anchors, and one pausable clock drives autonomous motion.

Use one roving group tab stop with arrows/Home/End; Tab enters active moons. Hover/focus reveals a transient preview, while activation pins it and moves focus to its first action. Pointer and focus channels follow U3 precedence; pointer movement cannot steal focus or dismiss a pin. Provide a safe pointer corridor, direct-hit-only planet transfer, outside/Escape dismissal, and viewport collision handling. Suppress synthetic mouse events after touch. Add a visible Pause motion control that stops only autonomous motion. Use a bottom-sheet preview on narrow screens and a stage-anchored nonmodal preview on desktop. Every preview has a visible 44px Close/unpin control that dispatches unpin and restores focus to its invoking moon. Include Open case study and policy-approved public/live actions. Groups containing private moons label the registry exit View public work in this capability; fully public groups use View all in this capability.

**Patterns to follow:** `GravityMap` synchronized DOM markers, `ProjectSphere` touch/reduced-motion behavior, and R3F `eventSource` for shared pointer coordinates.

**Test scenarios:**
- The server render contains seven groups and all 36 repository links before hydration; the first live frame swaps to markers without losing focus or creating duplicate accessibility links.
- Exactly one fallback tree exists; SSR, first-frame, context-loss, and recovery transitions preserve stable focus keys and mark the inactive tree `hidden` and `inert`.
- Focus remains mounted when pointer and keyboard select different planets; pointer leave and hover cannot dismiss a pinned preview.
- Hovering a planet exposes only its repository moons and opens no repository preview prematurely.
- Hovering a moon opens a transient preview; click/tap pins it; moving into the preview through the safe corridor does not dismiss it; outside dismissal and resize/orientation keep it usable.
- The visible Close/unpin control works with pointer, touch, Enter, and Space, and restores focus to the invoking moon; a second moon activation also unpins without navigating.
- Direct entry into another planet transfers the ring smoothly without stealing DOM focus or leaving stale preview content.
- Keyboard arrows/Home/End move around one roving group stop; Tab enters moons; Enter/Space pins and focuses the first action; Escape returns one level.
- Touch taps follow group → moon → action, synthetic mouse events do not double-fire, horizontal swipes change planets, and vertical gestures still scroll.
- Every pinned preview includes Open case study and the public-scope-correct registry exit; private/site-only source and offline live actions follow policy.
- Pause stops planet spin, moon drift, and automatic ring movement while leaving user-driven zoom functional.
- Save-Data and at-or-below-2 GB paths create no navigator canvas; unknown memory uses lite/static; context loss restores equivalent fallback focus.
- At 320px/400% zoom, 390px, 768px, and 1440px, markers and preview stay inside the viewport, reflow without two-dimensional scrolling, do not overlap incoherently, and provide 44px hit areas.
- A nonblank pixel check proves the navigator canvas actually renders rather than relying on masked screenshots.

**Verification:** Component, keyboard, touch, focus, fallback, and pixel tests prove the complete navigator before homepage integration.

### U13. Integrate the Navigator into the Hero

**Goal:** Replace the landing map while preserving the established hero and its route-level contracts.

**Requirements:** R1, R2, R3, R4, R5, R13, R16.

**Dependencies:** U2, U12, U16.

**Files:**
- `src/app/page.tsx`
- `src/app/page.test.tsx`
- `src/app/globals.css`
- `src/lib/cosmos-mode.ts`
- `src/lib/cosmos-mode.test.ts`
- `tests/visual/navigator.spec.ts`
- `tests/visual/portfolio.spec.ts`

**Approach:** Replace only the landing `GravityMap variant="landing"` with `CapabilityOrbit`. Preserve `.landing__words`, the existing grid and actions, proof link, and desktop/mobile composition. Migrate the old landing-map visual assertions in the same unit. Keep the server-rendered grouped navigator in the initial HTML and mount the scene only after the client capability decision. Scope canvas assertions separately: `.cosmic-bg` remains the background budget, while `.capability-orbit` owns the single foreground navigator canvas.

**Patterns to follow:** Existing hero geometry, `SiteChrome` scoped canvas checks, and the U12 host API.

**Test scenarios:**
- Hero words, actions, proof link, section order, and desktop/mobile composition remain intact.
- The initial HTML contains all 36 links; hydration does not duplicate accessibility destinations.
- Reduced motion, Save-Data, and memory at or below 2 GB create no navigator canvas; memory above 2 GB through 4 GB, or unavailable memory, uses lite navigator quality with a static starfield.
- Known capable mode creates one foreground navigator and the existing live starfield, for at most two homepage canvases; no runtime thermal-pressure behavior is claimed.
- Non-home routes gain no navigator canvas and existing `.cosmic-bg` canvas-count assertions retain their original scope.
- The old landing `GravityMap`, SVG tap-target assertions, and obsolete geometry tests are replaced by capability-planet semantics.
- A production-build nonblank pixel check confirms the integrated scene renders.

**Verification:** Homepage SSR and visual tests pass with the new navigator and no old landing-map assertions remain.

### U5. Rebuild Homepage Content

**Goal:** Replace everything below the planets with a short evidence-led narrative.

**Requirements:** R6, R14, R15.

**Dependencies:** U2, U13.

**Files:**
- `src/app/page.tsx`
- `src/app/page.test.tsx`
- `src/components/SignalGlance.tsx`
- `src/components/SignalGlance.test.tsx`
- `src/components/design/TransmissionClose.tsx`
- `src/components/design/ActivityLedger.tsx`
- `src/app/globals.css`
- `tests/visual/portfolio.spec.ts`

**Approach:** Render Selected work as four ranked editorial rows, not another card wall. Render Measured proof from every structured `measured` record; the current catalog has five across Orchestral and Argus. Each row shows value, project, method summary, source, and measured date. Render three capability rows linked to real projects. Replace `SignalGlance` with the tested five-row `ActivityLedger`, removing its old eight-row component and test. Replace the homepage’s `TransmissionClose` usage with `ContactClose`, but keep the old export available for U9’s About and Hire migration. Limit activity to five moving public projects with as-of/source and curated fallback; private repository activity is absent. Close with the role/problem/timeline email prompt and résumé/about actions. Remove “Four projects, measured,” “Recent engineering signal,” and the old generic close. Migrate the old homepage visual assertions in this unit.

**Patterns to follow:** `rankProjects`, `leadProjects`, structured `measured` records, and `buildSignalSummary`; evidence before decoration.

**Test scenarios:**
- Section order is Selected work, Measured proof, Capabilities, Current activity, Contact.
- With the current catalog, evidence contains two Orchestral records and three Argus records, not a cherry-picked subset.
- A project without `measured` never appears in the evidence table.
- Activity uses ActivityLedger with at most five public rows, no private repository activity, and preserves the fallback when GitHub returns no data; SignalGlance and its eight-row test are removed.
- Every project, source, email, résumé, and about action resolves.
- The old flagship heading, survey/transmission copy, and obsolete home visual assertions are absent; the homepage uses ContactClose while About and Hire still build against TransmissionClose until U9.

**Verification:** Homepage SSR tests confirm content and order, and desktop/mobile visual tests confirm the shorter page and working actions.

### U14. Rebuild the Work Registry

**Goal:** Make all public work searchable and scannable without burying the map or earlier work.

**Requirements:** R7, R13, R14, R15.

**Dependencies:** U2, U6.

**Files:**
- `src/app/projects/page.tsx`
- `src/components/FilterBar.tsx`
- `src/components/FilterBar.test.tsx`
- `src/components/GravityMap.tsx`
- `src/components/gravity-map.module.css`
- `src/lib/gravity-map.ts`
- `src/lib/gravity-map.test.ts`
- `tests/visual/portfolio.spec.ts`

**Approach:** Use a compact Work header, sticky desktop filters, and a map/list switch near the top. Preserve the exact `projects:group`, `projects:group-active`, and `?group=` event protocol. Keep the full SVG `GravityMap`. Search name, tagline, description, outcome, and stack; synchronize query, group, and status to the URL. Render public projects only and retain the private count. Show flagships when unfiltered, dense rows otherwise, and smaller tools in disclosure. Consume U6’s `repoCreatedAt`; remove the hardcoded year map.

**Patterns to follow:** Existing FilterBar URL/event protocol, `publicGithubUrl`, and catalog schema validation.

**Test scenarios:**
- Search matches a term found only in description and another found only in outcome.
- URL query, group, and status restore the same filtered result set and clear correctly; invalid group values fall back safely, and browser back/forward restores filter states.
- Direct `/projects?group=<id>` links from the navigator open the requested group rather than the unfiltered registry; the filtered public rows equal the navigator group’s public moons, while private moons retain only their preview dossier action.
- Map group selection updates the filter and emits the existing active-group event with unchanged names and payload meaning.
- Public counts and private count remain correct without sending private names to the client.
- All seven public earlier-work rows show years, including Crucible as 2026; none shows an em dash for missing year data.
- Keyboard and touch users can switch map/list and reach every project.
- Empty results show a real clear-filters action.

**Verification:** Filter, exact map/event protocol, privacy, and earlier-work tests pass; the registry is materially shorter and has no horizontal overflow at 375px.

### U15. Restyle Project Dossiers

**Goal:** Turn all 36 dossier pages into concise case studies with optional deep documentation.

**Requirements:** R8, R13, R14, R15.

**Dependencies:** U2, U7.

**Files:**
- `src/app/projects/[slug]/page.tsx`
- `src/app/projects/[slug]/opengraph-image.tsx`
- `src/components/dossier/ProjectHero.tsx`
- `src/components/dossier/CaseStudy.tsx`
- `src/components/dossier/DossierEvidence.tsx`
- `src/components/dossier/ProjectMedia.tsx`
- `src/components/dossier/DossierBody.tsx`
- `src/components/dossier/DossierSection.tsx`
- `src/components/dossier/DossierActivityTimeline.tsx`
- `src/components/dossier/ComponentsList.tsx`
- `src/components/dossier/DossierFooterNav.tsx`
- `src/components/dossier/demo/DossierDemoSection.tsx`
- `src/components/showcase/ShowcaseExplainer.tsx`
- `src/components/dossier/dossier-mode.test.tsx`
- `src/components/dossier/DossierEvidence.test.tsx`
- `src/components/dossier/ProjectMedia.test.tsx`
- `src/components/dossier/CaseStudy.test.tsx`
- `tests/visual/security.spec.ts`
- `tests/visual/portfolio.spec.ts`

**Approach:** Compose breadcrumb, project hero, at-a-glance problem/approach/result, conditional measured proof, case study, media/demo, implementation, public-only recent activity, collapsed documentation, and related work. Preserve `#evidence`, `#demo`, `#components`, and U7’s private publication boundary. Put the public sanitized README inside a native “Read documentation” disclosure, closed by default, with a canonical source action where allowed. Hide empty sections. Delegate `DossierEvidence` to `EvidenceTable`’s valid `<dl>` structure. Refresh project OG hierarchy with the shared type roles. Copy-bearing work has a separate publish-safe source and human approval checkpoint.

**Patterns to follow:** `EvidenceTable`, sanitized README handling, `dossier-mode.test.tsx`, and existing private display gates.

**Test scenarios:**
- A public measured project renders every measured record with method/source/date through `EvidenceTable`; an unmeasured project renders no evidence section.
- Orchestral’s README is collapsed initially and expands through native disclosure.
- Private `kate`, `pace-server`, and `khan` pages retain U7’s no-activity/no-README behavior and contain no repository URL or private repository identifier in HTML or client payload.
- Public component links retain in-tab `#components` behavior and public source links.
- Demo anchors, captions/transcripts, media fallback, and related navigation remain functional.
- Empty optional architecture, media, activity, or case-study fields produce no empty heading.
- Project OG output uses only approved type roles and no fabricated metric.
- Generated dossier copy has an approved publish-safe source and human privacy/factual review before it becomes a shipping artifact.

**Verification:** All 36 static pages build, public/private tests pass, and the Orchestral page no longer expands the full README by default.

### U8. Improve the Capability Sphere

**Goal:** Keep the distinctive SVG sphere and make its selection, scope, and motion controls useful.

**Requirements:** R9, R13.

**Dependencies:** U2.

**Files:**
- `src/app/projects/sphere/page.tsx`
- `src/components/sphere/ProjectSphere.tsx`
- `src/lib/sphere-layout.ts`
- `src/lib/sphere-projects.ts`
- `src/components/sphere/ProjectSphere.test.tsx`
- `src/components/sphere/ProjectSphere.motion.test.tsx`
- `src/app/projects/sphere/page.test.tsx`
- `src/app/sitemap.ts`
- `tests/visual/portfolio.spec.ts`

**Approach:** Preserve the SVG route and grouped-list parity. Add a selected-project panel with outcome, capability, and local/public-safe action. Make legend buttons filter/highlight and synchronize the grouped list. Derive scope counts at render time: `listedProjects().length` for the sphere and the public-filtered result length for `/projects`. Label their relationship without hardcoding 36 or 27; the baseline values are test inputs only. Add an explicit pause/play control. Keep touch two-tap behavior, keyboard naming, reduced-motion behavior, and return to Work.

**Patterns to follow:** Existing `ProjectSphere` selection/list parity and its motion test harness.

**Test scenarios:**
- Selecting a sphere project updates the panel and opens the correct dossier.
- Legend selection updates both the visual emphasis and grouped list.
- Scope text equals the values derived from `listedProjects()` and its public-filtered result, not hardcoded baseline counts, and leaks no private repository data.
- Pause stops automatic motion and Play resumes it; reduced motion creates no autonomous movement.
- Touch requires selection before opening and all targets remain at least 44px.
- Sitemap and canonical route remain unchanged.

**Verification:** Sphere interaction, motion, privacy, and route tests pass without introducing another WebGL context.

### U9. Rebuild About and Hire

**Goal:** Explain Luke’s background and role fit without raw activity machinery or inflated claims.

**Requirements:** R10, R14, R15.

**Dependencies:** U2.

**Files:**
- `src/app/about/page.tsx`
- `src/components/about/NowSection.tsx`
- `src/components/about/ContributionsSection.tsx`
- `src/app/hire/page.tsx`
- `src/components/hire/FeaturedWork.tsx`
- `src/app/hire/hire.test.tsx`
- `src/components/UpstreamContributions.tsx`
- `src/components/design/TransmissionClose.tsx`
- `tests/visual/portfolio.spec.ts`

**Approach:** Migrate About and Hire from `TransmissionClose` to `ContactClose`, then remove `TransmissionClose` and any unused exports. About uses a direct introduction, professional/personal boundary, three evidence-linked working principles, three recent publish-safe projects, selected merged contributions, and optional Show link. Remove the hardcoded Spotify “Listening to” card and the open-PR dashboard from the default narrative; keep complete contribution tables behind disclosure. Preserve `#now`, `#contributions`, and aliases. Hire leads with evals/retrieval/agent-runtime fit, email first, web résumé second, PDF as a format, four flagship proof rows, relevant Bartlett/LVT/Vivint experience, selected merged contributions, and contact. Preserve `#contact` and the existing Hire backdrop behavior. Do not add a fake contact form.

**Patterns to follow:** Existing contribution data states, résumé facts, and `HireBackdrop` motion/failure gates.

**Test scenarios:**
- About’s working-principle links open the relevant Argus or Orchestral evidence.
- Spotify embed and “Listening to” claims are absent.
- `/now` and `/contributions` resolve to the preserved About anchors.
- Contribution tables retain merged/open/closed data and unavailable states behind disclosure.
- Hire email and résumé actions work, with email first in order.
- Only Orchestral and Argus show measured values on Hire; Kurultai and Tallyline show nonnumeric shipped outcomes.
- `#contact` remains present and the backdrop still has zero canvas under reduced motion or Save-Data.
- About and Hire render ContactClose, no TransmissionClose import/export remains, and the full build passes after the shared component is removed.

**Verification:** About/Hire SSR, anchor, contribution fallback, and visual tests pass without private employer or repository leakage.

### U10. Rebuild Résumé and Formats

**Goal:** Align the web résumé and every generated format with the new system without losing content parity.

**Requirements:** R10, R12, R14, R15.

**Dependencies:** U1, U2.

**Files:**
- `src/app/resume/page.tsx`
- `src/components/ResumeDocument.tsx`
- `src/app/resume.json/route.ts`
- `src/app/resume.md/route.ts`
- `scripts/export-resume-pdf.mjs`
- `public/resume.pdf`
- `src/lib/resume-order.test.ts`
- `src/data/resume.ts`
- `src/app/hire/hire.test.tsx`
- `tests/visual/portfolio.spec.ts`

**Approach:** Restyle the existing `ResumeDocument` with name, role, contact, PDF/projects/email actions, profile, capabilities, selected projects, experience, education/awards, revised date, and formats. Set page metadata title to `Résumé` so the layout produces one name. Keep HTML, JSON, Markdown, and PDF sourced from `resume.ts` and `resume-order.ts`. Update the PDF’s role-based print scale and regenerate the committed artifact. Preserve public-contact defaults and no-phone behavior.

**Patterns to follow:** `resume-order.ts`, JSON/Markdown route parity, and `scripts/export-resume-pdf.mjs`.

**Test scenarios:**
- HTML title is exactly `Résumé · Luke Kimball`.
- JSON and Markdown retain the same ranked project order and canonical links as HTML.
- PDF generation stays within the configured one-to-two-page limit and contains the selected public content.
- Regenerated PDF bytes differ only when source content or presentation intentionally changes.
- Public pages do not expose private contact details.
- All four formats expose working local or canonical destinations.

**Verification:** Resume order/parity tests pass, PDF generation succeeds, and web/print visual checks show no clipped content.

### U11. Close States, Routes, and Release Gates

**Goal:** Finish the shared surfaces, remove retired implementation safely, and prove the whole site before shipping.

**Requirements:** R5, R11, R12, R13, R14, R15.

**Dependencies:** U5, U6, U7, U8, U9, U10, U12, U13, U14, U15, U16.

**Files:**
- `tests/fixtures/route-contract.json`
- `tests/fixtures/analytics-migration.json`
- `scripts/check-route-contract.mjs`
- `scripts/check-route-contract.test.mjs`
- `src/app/loading.tsx`
- `src/app/error.tsx`
- `src/app/global-error.tsx`
- `src/app/not-found.tsx`
- `src/app/sitemap.ts`
- `src/app/projects/[slug]/opengraph-image.tsx`
- `src/app/globals.css`
- `src/app/design-system/layout.css`
- `src/app/design-system/primitives.css`
- `src/components/SiteChrome.tsx`
- `src/components/SiteChrome.test.tsx`
- `.github/workflows/ci.yml`
- `tests/visual/portfolio.spec.ts`
- `tests/visual/security.spec.ts`
- `tests/visual/redirects.spec.ts`
- `tests/visual/navigator.spec.ts`
- `scripts/site-map.mjs`
- `docs/planets.md`
- `docs/analytics.md`
- `README.md`

**Approach:** Align utility states and share surfaces with the rebuilt primitives while preserving retry and safe error behavior. Update global style cleanup only after each route has migrated; remove selectors proven unused by search and tests, not by blind deletion. Keep `.scene-overlay` and live scene styles. Update the `SiteChrome` context-budget comment to the exact memory/software tiers, with a static starfield whenever the navigator is lite or absent. Add the deterministic navigator spec to CI alongside redirect/security specs; retain the full screenshot suite as a required local release gate. Verify every entry in U16’s reviewed route-contract fixture independently of link reachability, including HTML, machine, API, canonical, metadata, OG, redirect, and anchor contracts. Execute the control-level analytics migration table and preserve the exact `/projects` event protocol. Require the public-scope-correct View all/View public work action to resolve to a real group-filtered `/projects` destination. Preserve analytics names for equivalent actions, document new group/moon/preview events, and ensure no event attribute contains private repository identifiers. Review generated copy against source facts and remove any abandoned prototype or duplicate component code.

**Patterns to follow:** Existing redirect/security specs and `SiteChrome` scoped canvas assertions.

**Test scenarios:**
- Loading announces status, error retry works, global error remains self-contained, and not-found offers real Work/Home links.
- No page or API payload exposes production stack traces, private repository identifiers, private activity, or private runtime SHOWCASE content.
- Every route-contract fixture entry returns its expected status, content type, canonical, metadata, and anchors even when no longer linked from `/`.
- The public-scope-correct registry action opens the correct group-filtered `/projects` destination and the existing `/projects` event names and payload meanings remain exact.
- All 36 dossier routes, sphere, resume formats, APIs, redirects, `llms.txt`, sitemap, robots, and OG routes return their expected status and content type.
- Equivalent surviving controls retain their analytics names, retired landing events follow the migration table, new navigator events follow `docs/analytics.md`, and no analytics attribute contains private repository identifiers.
- No obsolete GravityMap landing assertions or `.solar-system` production markup remain; the new scene uses its own module styles.
- The design guard has no allowlist and CI runs type/privacy/navigator checks.
- Home has zero canvases under reduced motion/Save-Data/at-or-below-2 GB, one lite navigator with a static starfield above 2 GB through 4 GB or when memory is unknown, and at most two when memory is known and capable.
- The full visual route and touch matrices pass at 320px/400% zoom and above with 44px targets, no two-dimensional scrolling, and no overflow.
- Keyboard, focus, contrast, captions/transcripts, and reduced-motion checks pass across rebuilt routes.

**Verification:** Full local visual suite and all CI gates pass, route inventory is complete, documentation matches shipped behavior, and production smoke checks cover home, work, public/private dossiers, sphere, and résumé formats.

---

## Verification Contract

| Gate | Scope | Required outcome |
|---|---|---|
| `npm run lint` | ESLint, design-system guard, privacy source check | Zero errors and warnings; no raw sizes, extra families, or private identifiers |
| `npm run test` | Vitest unit and component suites | All tests pass, including DTO, interaction, type guard, measured data, and format parity |
| `npm run build` | Next.js production build and TypeScript | Zero errors and zero build warnings; all 36 dossier pages generate |
| `npm run check:privacy:built` | Built HTML, chunks, RSC, public text files | No private repository names, URLs, or contact data |
| `node scripts/export-resume-pdf.mjs` | Committed résumé PDF | Regeneration succeeds within the page limit and matches source content |
| CI Playwright selection | Redirect, security, and `navigator.spec.ts` | All deterministic interaction, fallback, privacy, and route-security checks pass |
| `npm run test:visual` | Full local screenshot, route, canvas, and touch matrix at 320px/400% zoom and above | All tests pass; every changed baseline is reviewed intentionally |
| Moderated task review | Local production build after U13 and before Phase 3 | Luke and at least two representative reviewers find a named capability, repository, evidence, and contact using mouse, keyboard, touch, and static fallback; observed failures are fixed before continuing; no unsupported conversion claim |
| Lighthouse against production build | `/`, `/projects`, `/projects/orchestral` on mobile and desktop | At least 90 in all four categories |
| Production smoke | Home, work, sphere, representative public/private dossiers, résumé formats | Expected content, actions, status codes, and fallbacks verified after deployment |

Every unit runs the gates relevant to its changed surface. U11 requires the complete set. Visual baseline updates use the intentional update path only after inspecting the rendered result. A green build alone is not proof of visual or interaction success.

---

## Definition of Done

- Every R-ID is implemented and covered by at least one named test or verification gate.
- All implementation units are complete; no dead controls, placeholder sections, abandoned prototypes, or unreferenced new components remain.
- The homepage has one coherent planet-to-moon interaction across mouse, keyboard, touch, and static fallback.
- The hero words and composition remain intact; all content below `landing` and every inner-page presentation are rebuilt.
- The source and built output contain no private repository identifiers or URLs outside the existing approved public surface.
- Exactly two font families are loaded and exactly eight size roles are available, with no raw-size allowlist.
- Every metric has a real method, source, and date. No generated copy ships without human verification.
- Every route, anchor, redirect, machine format, API, and share image in the inventory works.
- All modified behavior has tests, all required gates pass, and all intentional visual changes have reviewed baselines.
- Documentation in `docs/planets.md` and `README.md` matches the shipped implementation.
- Commits use conventional format, contain no secrets, and leave tests and lint passing.
- Merged PRs have green checks. Production smoke passes after Railway deployment.

---

## Risk Analysis & Mitigation

| Risk | Mitigation |
|---|---|
| Two WebGL contexts increase mobile memory and thermal cost | Use deterministic memory/software tiers, static starfield whenever the navigator is lite or absent, DPR/quality limits, offscreen pause, and production-build Lighthouse checks; claim no thermal-pressure coordination |
| Private data bypasses pages through APIs or runtime markdown | Filter private entries at the activity/repository data boundary, remove SHOWCASE.md rendering, and test page, API, fixture, and built-output payloads |
| A shared close component is removed while consumers remain | Migrate the homepage first, then About and Hire, and remove TransmissionClose only after all consumers use ContactClose |
| Phased work creates a mixed production site | Merge green phase PRs into the integration branch only; release one complete result to main after Phase 5 |
| Route or control contracts disappear outside link discovery | Capture a reviewed pre-rebuild fixture for unlinked routes, anchors, metadata, redirects, and analytics migrations before homepage work |
| Earlier-work dates disappear on the next catalog sync | Own `github.createdAt` through GraphQL, schema, bot render keys, and unchanged-sync round-trip tests |
| Private material leaves the repository through authoring prompts | Restrict prompts to public or publish-safe fields, require human privacy review, and keep private copy human-authored when necessary |
| Camera zoom separates planets from DOM hit targets | Drive canvas groups and `Html` markers from one transform source; test hit areas and popup placement at three widths |
| Seven planets and their moons become unreadable | Show only active-group moons, use short mobile labels, collapse inactive groups during focus, and use a bottom-sheet preview on phones |
| A whitelist DTO still leaks private metadata | Construct a new DTO field-by-field, test all nine private fixtures, and run built-output privacy and private-dossier browser tests |
| Reusing `GravityCentre.members` drops pinned leads | Build moons from all listed projects and test the 36-item population and per-group counts |
| Hover/pin behavior causes accidental navigation or lost previews | Separate transient hover from pinned activation, provide a safe pointer corridor, suppress synthetic touch mouse events, and test focus return |
| Type migration causes widespread visual regressions | Migrate once before route restyling, enforce the guard in lint, and require reviewed full visual baselines |
| OpenRouter MCP is absent or its OAuth key expires | Treat connection as a prerequisite, pin the model, and stop copy work rather than silently changing provider or model |
| Deterministic interaction tests pass while canvas rendering is broken | Add nonblank canvas pixel checks and scoped canvas-count assertions in addition to masked screenshots |
| Full visual suite remains outside ordinary CI | Add `navigator.spec.ts` to CI and require full `npm run test:visual` locally before visual PR merge and final release |
| Résumé formats drift during restyling | Keep one source, test format parity, and regenerate/verify the committed PDF in the same unit |

---

## System-Wide Impact

- **Client/server boundary:** Only strict, publish-safe DTO fields cross into client props. The builder is server-only; client-boundary tests prevent catalog, filesystem, token, private-environment, and legacy visual-moon imports.
- **Lifecycle and motion:** `CapabilityOrbit` is the single lifecycle and focus owner. Stable focus keys survive hydration and renderer failure; one rig and motion clock prevent transform and fallback divergence.
- **Accessibility:** The DOM hierarchy is authoritative, pointer and focus channels cannot unmount each other, one roving group stop limits tab bloat, and static disclosures expose the same 36 destinations without hover or canvas.
- **Privacy and analytics:** All nine private projects follow the same action and no-activity/no-README/no-SHOWCASE policy in previews, pages, APIs, RSC payloads, fixtures, built output, and analytics attributes. Public repository URLs pass the existing second gate. Authoring prompts use only publish-safe material.
- **Performance and deployment:** The homepage alone may mount the navigator. Memory/software tiers keep the starfield static whenever the navigator is lite or absent; no thermal-pressure claim is made. Non-home routes add no global canvas. Green phase PRs stay on the integration branch until one complete Railway release.
- **Data lifecycle:** Bot-owned repository creation dates survive canonical identity matching, schema validation, GraphQL projection, render, and unchanged sync. Earlier-work years cannot silently revert to missing values or be skipped as stale because of case mismatches.
- **SEO, machine readers, and controls:** SSR retains all 36 local links, metadata and canonical routes remain stable, private-source index policy is unchanged, and résumé/JSON-LD/machine outputs stay in parity. A pre-rebuild fixture covers unlinked routes and control-level analytics migrations.
- **Maintainability:** Shared primitives and the type guard replace page-local styling. The two SVG explorers remain intact, while the new R3F scene has one data model and one interaction owner.

---

## Phased Delivery

- **Phase 1 — Foundation:** U1 and U16 land first, with U16 reviewed before U2; U3, U6, and U7 follow independently. The type system, shell, DTO/state model, sync-safe dates, private publication boundary, and pre-rebuild route/analytics contract are independently testable.
- **Phase 2 — Homepage:** U4, U12, U13, U5. Characterize and adapt low-level primitives, prove the host, replace the landing map, then replace all content below it; no old homepage remains below the cut line.
- **Phase 3 — Work surfaces:** U14, U15, U8. Registry, all dossiers, and sphere ship with route and privacy coverage.
- **Phase 4 — Credibility pages:** U9, U10. About, Hire, and all résumé formats ship together.
- **Phase 5 — Release:** U11. Utility states, cleanup, documentation, CI, full visual review, and production verification close the rebuild.

Each phase lands as a focused PR or small sequence of green PRs against `feat/capability-orbit-site-rebuild`. Merge into the integration branch as checks pass. A phase does not merge with failing checks, missing tests, or a partial route. After Phase 5, open one release PR from the integration branch to `main`; Railway deploys only that complete result. This avoids a mixed old/new production site during phased work.