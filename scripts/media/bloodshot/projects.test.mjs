import { describe, expect, it } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { findIssues } from "../lib/sanitize.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");
const ARGUS_DIR = path.join(ROOT, "scripts/media/bloodshot/argus");

const PROJECTS = [
  {
    name: "launch",
    project: "scripts/media/bloodshot/argus/argus-launch.json",
    frames: 900,
    duration: 15,
    captions: "public/media/captions/argus-release.vtt",
    transcript: "scripts/media/bloodshot/argus/transcripts/argus-launch.txt",
    cueCount: 4,
    requiredCopy: [
      "RECORD ONCE.\nREPLAY FREE.",
      "HEAL THE DRIFT.\nNOT THE TEAM.",
      "EVERY RUN HAS\nA PRICE.",
      "$0.0014",
      "0 of 6",
      "GEMINI-2.5-FLASH-LITE / MEASURED 2026-09-30",
    ],
  },
  {
    name: "explainer",
    project: "scripts/media/bloodshot/argus/argus-explainer.json",
    frames: 4740,
    duration: 79,
    captions: "public/media/captions/argus-demo.vtt",
    transcript: "scripts/media/bloodshot/argus/transcripts/argus-explainer.txt",
    cueCount: 22,
    requiredCopy: [
      "HOW ARGUS\nWORKS",
      "Cold: $0.0014.\nWarm: 0 vision calls.",
      "gemini-2.5-flash-lite on the 3-task fixture.",
      "SOURCE: DOCS/EVALS/2026-09-30.MD / MEASURED 2026-09-30",
      "A finding that fails on head and passes on base\nis stamped reproduced.",
      "0 VISION CALLS / $0.0000",
    ],
  },
];

function read(relPath) {
  return readFileSync(path.join(ROOT, relPath), "utf8");
}

function parseTimestamp(value) {
  const match = /^(\d{2}):([0-5]\d):([0-5]\d)\.(\d{3})$/.exec(value);
  if (!match) throw new Error(`Invalid WebVTT timestamp: ${value}`);
  return Number(match[1]) * 3600 + Number(match[2]) * 60 + Number(match[3]) + Number(match[4]) / 1000;
}

function parseVtt(body) {
  const blocks = body.trim().split(/\r?\n\r?\n/);
  expect(blocks[0]).toBe("WEBVTT");
  return blocks.slice(1).map((block) => {
    const lines = block.split(/\r?\n/);
    expect(lines.length).toBeGreaterThanOrEqual(3);
    const [startRaw, endRaw] = lines[1].split(" --> ");
    return {
      index: Number(lines[0]),
      start: parseTimestamp(startRaw),
      end: parseTimestamp(endRaw),
      text: lines.slice(2).join(" ").trim(),
    };
  });
}

function maxConcurrentClips(clips) {
  const events = clips.flatMap((clip) => [
    { frame: clip.at, delta: 1 },
    { frame: clip.at + clip.duration, delta: -1 },
  ]);
  events.sort((a, b) => a.frame - b.frame || a.delta - b.delta);
  let active = 0;
  let peak = 0;
  for (const event of events) {
    active += event.delta;
    peak = Math.max(peak, active);
  }
  return peak;
}

describe.each(PROJECTS)("$name Bloodshot project", (spec) => {
  const project = JSON.parse(read(spec.project));

  it("has a valid project envelope and clip geometry", () => {
    expect(project.version).toBe(1);
    expect(project.rate).toBe("60");
    expect(project.size).toEqual([1920, 1080]);
    expect(project.clips.length).toBeGreaterThan(0);
    expect(maxConcurrentClips(project.clips)).toBeLessThanOrEqual(64);

    const mediaIds = new Set(Object.keys(project.media));
    const tracks = new Set();
    for (const clip of project.clips) {
      expect(mediaIds.has(clip.src), `${clip.id} src ${clip.src}`).toBe(true);
      expect(tracks.has(clip.track), `duplicate track ${clip.track}`).toBe(false);
      tracks.add(clip.track);
      expect(Number.isInteger(clip.at)).toBe(true);
      expect(Number.isInteger(clip.duration)).toBe(true);
      expect(clip.at).toBeGreaterThanOrEqual(0);
      expect(clip.duration).toBeGreaterThan(0);
      expect(clip.at + clip.duration).toBeLessThanOrEqual(spec.frames);
      expect(clip.rect).toHaveLength(4);
      for (const value of clip.rect) {
        expect(Number.isInteger(value)).toBe(true);
        expect(value % 2).toBe(0);
      }
    }
  });

  it("references only checked-in relative assets", () => {
    expect(JSON.stringify(project)).not.toMatch(/\/Users\/|\/tmp\//);
    for (const [id, source] of Object.entries(project.media)) {
      if (typeof source !== "string") continue;
      expect(path.isAbsolute(source), `${id} asset ${source}`).toBe(false);
      expect(source.startsWith("../"), `${id} escapes project directory`).toBe(false);
      expect(existsSync(path.join(ARGUS_DIR, source)), `${id} asset ${source} missing`).toBe(true);
    }
  });

  it("contains the reviewed factual copy", () => {
    const text = Object.values(project.media)
      .filter((source) => source && typeof source === "object" && source.type === "text")
      .map((source) => source.text)
      .join("\n");
    for (const required of spec.requiredCopy) {
      expect(text).toContain(required);
    }
  });

  it("keeps every project string clean for privacy and sanitization", () => {
    const strings = [];
    const collect = (value) => {
      if (typeof value === "string") strings.push(value);
      else if (Array.isArray(value)) value.forEach(collect);
      else if (value && typeof value === "object") Object.values(value).forEach(collect);
    };
    collect(project);
    expect(findIssues(strings.join("\n"))).toEqual([]);
  });

  it("ships clean, matching captions and transcript", () => {
    const vtt = read(spec.captions);
    const transcript = read(spec.transcript);
    expect(findIssues(vtt)).toEqual([]);
    expect(findIssues(transcript)).toEqual([]);
    expect(transcript.trim().length).toBeGreaterThan(200);

    const cues = parseVtt(vtt);
    expect(cues).toHaveLength(spec.cueCount);
    let previousEnd = 0;
    for (const [i, cue] of cues.entries()) {
      expect(cue.index).toBe(i + 1);
      expect(cue.text.length).toBeGreaterThan(0);
      expect(cue.start).toBeGreaterThanOrEqual(previousEnd);
      expect(cue.end).toBeGreaterThan(cue.start);
      expect(cue.end).toBeLessThanOrEqual(spec.duration);
      previousEnd = cue.end;
    }
  });
});
