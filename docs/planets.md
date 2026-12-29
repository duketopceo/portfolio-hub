# Planets: the capability orbit navigator

The capability navigator presents the listed portfolio as seven capability
planets. Each planet is a capability group; its floating moons are the
repositories in that group. It is built from the strict server DTO in
`src/lib/capability-orbit.ts` and the low-level scene primitives in
`src/components/scene/`, not from the legacy project-centric `OrbitalScene`.

The server render is the complete experience: seven groups and all 36
repository links, with no canvas. After hydration the host makes one
capability decision. The scene is requested only when the visitor engages the
navigator with pointer, focus, or touch; when allowed, it mounts and switches
interaction only after a real first frame. The same fallback tree remains
mounted for no-JS, context-loss, and recovery paths.

## Data contract

`buildCapabilityOrbit()` returns a Zod-validated `CapabilityOrbitDTO`:

- `groups[]`: the seven U3 capability ids, labels, descriptions, counts, moon
  lists, and the group registry link.
- `moons[]`: curated display name, outcome, local dossier href, privacy and
  pin flags, policy-approved actions, and a whitelisted `SceneBodyVisual`.
- `visual`: surface, palette, seed, tilt, rotation speed, atmosphere, size,
  shape, colour, and rings. Authored legacy moon labels and URLs are never
  copied into this client payload.

Private repositories expose only the curated local dossier action. Public
repositories may add `View source`, `Open demo`, or `Open production` when
those destinations exist. Site-only entries do not invent a source link.
Registry exits use the exact U3 labels: `View all in this capability` for
fully public groups and `View public work in this capability` for groups that
contain private moons.

## Scene composition

`CapabilityScene` composes U4 primitives directly:

- `SceneFrame` for canvas lifecycle, overlay, status, and context restoration
- `FitScale` for the stage-responsive rig
- `Star`, shared sphere geometry, and `Planet` for the lit bodies
- `orbit-layout` math for ring slots, radii, flex, and moon offsets

It does not import `OrbitalScene`, `EnrichedProject`, or the legacy
stack/live `Moons` composition.

One `useFrame` rig writes Three refs for camera damping, ring flex, planet
spin, repository-moon orbits, and the DOM marker anchors. Per-frame work never
sets React state. Group and moon markers portal into `SceneFrame`'s sibling
overlay, so the canvas stays decorative and `aria-hidden` while the DOM
markers remain the sole interaction and accessibility authority.

## Interaction and focus

- One roving tab stop covers the seven groups. Arrow keys, Home, and End move
  it; Tab enters the active group's repository moons.
- Hover or focus reveals a transient preview. Enter/Space or click/tap pins
  it; keyboard pinning focuses the first preview action.
- Pointer and focus channels are independent. Hover does not steal focus or
  dismiss a pin. Pointer entry uses direct hits only, and a safe corridor
  keeps the preview open between a moon and its card.
- Escape unwinds one level: preview, moon, group, then the ring. The visible
  Close control unpins and restores the invoking moon.
- Touch taps use captured pointerup activation so a moving marker cannot lose
  its click to ancestor retargeting. Synthetic mouse events are suppressed for
  800 ms after touch; vertical gestures remain scrollable.
- Pause motion stops autonomous spin, moon orbits, and ring movement only.
  Camera damping and pointer parallax remain responsive.

Stable logical focus keys are `group:<capability-id>`,
`repository:<slug>`, and `preview:<slug>`. They survive hydration, first
frame, context loss, and fallback restoration. The inactive tree is `hidden`
and `inert`; only the active tree owns the preview and its DOM id.

The desktop preview is a nonmodal stage-anchored card with collision
flipping and clamping. At narrow widths it becomes a bottom sheet. Both forms
keep a visible 44px Close target and reflow without horizontal scrolling at
320px/400% zoom, 390px, 768px, and 1440px.

## Capability gates

`pickNavigatorMode()` and `pickCosmosMode()` share one deterministic startup
tier. The navigator and the background starfield therefore cannot drift into
a live starfield beside a lite or static navigator:

| Condition                                                        | Navigator                            | Background starfield |
| ---------------------------------------------------------------- | ------------------------------------ | -------------------- |
| Save-Data, reduced motion, no WebGL, or known memory <= 2 GB     | Static fallback, no navigator canvas | Static SVG plate     |
| Software GL, known memory > 2 GB through 4 GB, or unknown memory | Lite canvas                          | Static SVG plate     |
| Known memory > 4 GB with a usable GPU                            | Full canvas                          | Live WebGL starfield |

The `?cosmos=live` QA override can promote software GL to the full tier only
when memory is known and greater than 4 GB. It cannot bypass Save-Data,
reduced motion, missing WebGL, unknown memory, or memory <= 4 GB. A first-frame
watchdog, renderer errors, and context loss return to the same
focus-preserving fallback rather than leaving a blank stage.

At most two home canvases exist in the full tier: one navigator and one
background. Lite has one navigator canvas and the static starfield; static has
no navigator or background canvas. Non-home routes keep the static background
and never create a background GPU context.

The dossier hero's decorative arc canvas follows the same progressive rule:
it renders only for fine-pointer, desktop-sized viewports with motion allowed.
Touch-sized screens and reduced-motion users keep the static hero composition
instead of running a full pixel-field redraw every frame.

## Module layout

- `src/components/capability-orbit/CapabilityOrbit.tsx`: lifecycle, reducer,
  focus restoration, pointer/touch policy, and tree ownership
- `CapabilityScene.tsx`: U4 composition and the single damped frame rig
- `CapabilityMarkers.tsx`: accessible group/moon controls and touch capture
- `RepositoryPreview.tsx`: DTO-action preview and stage collision handling
- `CapabilityFallback.tsx`: the single server-rendered disclosure tree
- `capability-orbit.module.css`: scene, marker, preview, fallback, and
  responsive styling
- `src/lib/capability-orbit.ts`: strict server DTO and privacy policy
- `orbit-interaction.ts`: pure reducer and stable focus-key helpers

## Verification

Focused component tests cover SSR, stable focus keys, keyboard and pointer
channels, pinning, Escape levels, private actions, touch suppression, and
scene composition:

```sh
npx vitest run \
  src/components/capability-orbit/CapabilityOrbit.test.tsx \
  src/components/capability-orbit/CapabilityScene.test.tsx
```

`tests/visual/navigator.spec.ts` covers SSR counts, live canvas and nonblank
WebGL pixels, keyboard/Escape, pin independence, touch, four responsive
viewports, Save-Data, reduced motion, and <= 2 GB memory. Its default target is
`/`; U13 owns the homepage mount. `U12_NAVIGATOR_PATH` can point the suite at
an isolated local host while the navigator is unmounted.
