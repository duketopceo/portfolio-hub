# Bloodshot launch and explainer films

Source projects for the Portfolio Hub launch and explainer video pipeline. Argus is the pilot. Its films are ready for review, but they are not live on the catalog or media host yet.

## Argus pilot

| Film | Output | Length | Format |
| --- | --- | --- | --- |
| Launch | `argus-launch.json` | 15 s, 900 frames | 1920x1080 at 60 fps, H.264 High, yuv420p |
| Explainer | `argus-explainer.json` | 79 s, 4740 frames | 1920x1080 at 60 fps, H.264 High, yuv420p |

The launch film is a 15-second hook: record once, replay free, heal only on drift. The explainer walks through the problem, the record-fingerprint-replay loop, the measured fixture result, a real cached terminal run, and the reproduce-before-blocking rule.

Measured claims come from Argus `DOCS/EVALS/2026-09-30.MD`: `gemini-2.5-flash-lite`, three-task fixture, cold run `$0.0014` and 3/3 passing with six vision calls, warm run `$0.0000` and 3/3 passing with zero vision calls. The PR screenshot is labeled as a separate review run, not as the fixture result.

## Files

- `argus/build_launch.py` and `argus/build_explainer.py` generate the Bloodshot project JSON.
- `argus/argus-launch.json` and `argus/argus-explainer.json` are committed build outputs.
- `argus/assets/` holds the screenshot, fingerprint textures, and recorded terminal cast.
- `argus/transcripts/` holds the full on-screen transcripts.
- `public/media/captions/argus-release.vtt` and `argus-demo.vtt` hold the caption tracks.
- `projects.test.mjs` checks projects, assets, clip geometry, copy, captions, transcripts, and sanitizer findings.

## Rebuild

Run from the repository root with Python 3.11+:

```bash
python3 scripts/media/bloodshot/argus/build_launch.py
python3 scripts/media/bloodshot/argus/build_explainer.py
```

The scripts resolve all paths relative to their own location. Rebuilding should reproduce the committed JSON byte for byte.

## Validate

Bloodshot 0.1.1 standalone `project render` can fail to locate its bundled render helper ([bloodshot#76](https://github.com/anomalyco/bloodshot/issues/76)). Set `BLOODSHOT_PROJECT_RENDER` to a helper path built from the matching source release before rendering.

```bash
export BLOODSHOT_PROJECT_RENDER=/path/to/project_render
bloodshot project validate scripts/media/bloodshot/argus/argus-launch.json
bloodshot project validate scripts/media/bloodshot/argus/argus-explainer.json
npx vitest run scripts/media/bloodshot/projects.test.mjs
node scripts/media/sanitize.mjs public/media/captions/argus-release.vtt public/media/captions/argus-demo.vtt scripts/media/bloodshot/argus/transcripts/argus-launch.txt scripts/media/bloodshot/argus/transcripts/argus-explainer.txt
```

## Render

```bash
bloodshot project render scripts/media/bloodshot/argus/argus-launch.json --codec h264 --replace -o "$HOME/Downloads/argus-launch.mp4"
bloodshot project render scripts/media/bloodshot/argus/argus-explainer.json --codec h264 --replace -o "$HOME/Downloads/argus-explainer.mp4"
```

Posters can be rendered from the same project:

```bash
bloodshot project still scripts/media/bloodshot/argus/argus-launch.json --at f150 -o "$HOME/Downloads/argus-launch-poster.png" --replace
bloodshot project still scripts/media/bloodshot/argus/argus-explainer.json --at f2520 -o "$HOME/Downloads/argus-explainer-poster.png" --replace
```

QA must pass flash checks. The pilot QA reported zero flash violations for both films. The QA tool also emits frozen-span warnings during held shots; those are warnings, not black-frame or flash failures.

## Publishing gate

Nothing in `src/data/catalog/argus.json` changes in the pilot PR.

1. Review both films, posters, pacing, typography, claims, and privacy.
2. Upload the approved MP4s and posters to the media host.
3. Confirm range requests return `206` and `Accept-Ranges: bytes`.
4. Map the launch film to `media.release` and the explainer to `media.demo`.
5. Set `sanitized: true` only after approval.

Caption filenames already match the Media docs convention: `argus-release.vtt` for the release film and `argus-demo.vtt` for the demo/explainer film.
