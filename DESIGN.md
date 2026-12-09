# Cosmic Intelligence — Design Standard

`BRAND.md` is the sole canonical Star Chart standard for this repository.

This file intentionally preserves only the retired HUD baseline's pointer. The
older launch-blue, Exo, zero-radius, backdrop-blur direction is
superseded and must not be used for new work.

Exception, 2026-11-14 (owner request; do not revert silently): the background is deep space and stars only: a
layered warm-white starfield on every page, with a pre-rendered static still. The black hole that the
2026-11-10 exception introduced is removed; there is no central object. See `BRAND.md` ("Background
contract"). The HUD tokens and Exo type stay retired.

Current authority:

- Visual system: `BRAND.md`
- Global tokens and legacy orchestration: `src/app/globals.css`
- Design-system layer: `src/app/design-system/`
- Shared composition primitives: `src/components/design/`
- Mechanical guardrails: `scripts/check-design-system.mjs`
- Route baselines: `tests/visual/`

Any conflict between this file and `BRAND.md` resolves in favor of `BRAND.md`.

## Direction summary (2026-10-11)

Direction name: **Star Chart** (neo-industrial survey instrument; brand: Cosmic Intelligence).
Dark-only by design: solid squared plates, hairline borders, Archivo plus JetBrains
Mono marginalia, one teal signal. Tokens live in `src/app/design-system/tokens.css`
(contrast verified 2026-10-11: text 16.8:1, muted 7.8:1, faint 5.0:1+, accent 10.7:1
on `--color-bg`; all AA). Logo proposal: `assets/brand/` (survey reticle). Reference
lock and the full decision ledger are `BRAND.md` and `COSMIC-REBRAND-PLAN.md`.
