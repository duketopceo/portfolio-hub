import { readdirSync, readFileSync, statSync } from "node:fs";
import { extname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { forbidden } from "./lib/privacy-patterns.mjs";

const root = fileURLToPath(new URL("..", import.meta.url));
const scannedRoots = ["src", "public", "docs", "scripts", "tests", ".github"];
const extensions = new Set([
  ".css",
  ".html",
  ".js",
  ".jsx",
  ".json",
  ".md",
  ".mjs",
  ".ts",
  ".tsx",
  ".txt",
  ".yaml",
  ".yml",
]);
const skippedNames = new Set(["package-lock.json", "bun.lock"]);
const skippedDirectories = new Set([
  "__screenshots__",
  "node_modules",
  ".artifacts",
  "test-results",
]);
// Bloodshot encodes vector path control points as long decimals. Those numeric
// arrays trip the coordinate heuristic, so projects.test.mjs scans every string
// value in each project against the same forbidden patterns instead.
const generatedVideoProjects = /^scripts\/media\/bloodshot\/.+\/[^/]+\.json$/;

function lineOf(source, index) {
  return source.slice(0, index).split("\n").length;
}

function shouldScan(path) {
  if (skippedNames.has(path.split("/").pop())) return false;
  if (/\.(?:test|spec)\.[tj]sx?$/.test(path)) return false;
  if (generatedVideoProjects.test(relative(root, path))) return false;
  return extensions.has(extname(path));
}

function* walk(directory) {
  let entries;
  try {
    entries = readdirSync(directory);
  } catch {
    return;
  }

  for (const entry of entries) {
    const path = join(directory, entry);
    const stat = statSync(path);
    if (stat.isDirectory()) {
      if (!skippedDirectories.has(entry)) yield* walk(path);
    } else if (shouldScan(path)) {
      yield path;
    }
  }
}

const failures = [];

function scanFile(path) {
  const rel = relative(root, path);
  const source = readFileSync(path, "utf8");

  for (const { label, pattern } of forbidden) {
    for (const match of source.matchAll(new RegExp(pattern, "gi"))) {
      failures.push(`${rel}:${lineOf(source, match.index)} ${label}`);
    }
  }
}

for (const scannedRoot of scannedRoots) {
  for (const path of walk(join(root, scannedRoot))) scanFile(path);
}

for (const entry of readdirSync(root)) {
  const path = join(root, entry);
  if (statSync(path).isFile() && shouldScan(path)) scanFile(path);
}

if (failures.length > 0) {
  console.error("Privacy source check failed:");
  for (const failure of failures) console.error(`- ${failure}`);
  process.exit(1);
}

console.log("Privacy source check passed.");
