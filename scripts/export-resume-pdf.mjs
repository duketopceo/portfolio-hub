// Renders a 1–2-page Letter PDF from src/data/resume.ts using Playwright Chromium.
// Usage:
//   node scripts/export-resume-pdf.mjs                        # writes public/resume.pdf (public contact: hello@luke-the-duke.com, no phone)
//   node scripts/export-resume-pdf.mjs --out <path>           # writes PDF (respects RESUME_EMAIL and RESUME_PHONE env vars)
import { readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { chromium } from "@playwright/test";
import { catalogFileNames } from "./lib/catalog-files.mjs";

// Import-free TypeScript, loaded under Node's native type stripping, so the
// PDF uses the same ranking code as the web page, JSON and Markdown.
const { buildRanking, orderByRank, DEFAULT_PIN_COUNT } = await import("../src/lib/ranking-core.ts");
const { RANKING_PINS } = await import("../src/data/ranking-pins.ts");
const {
  PRINT_TYPE_SCALE,
  SELF_CONTAINED_FONT_STACKS,
  TYPE_SCALE_ROLES,
} = await import("../src/lib/type-scale.ts");
const printTypeTokens = TYPE_SCALE_ROLES.map(
  (role) => `    --text-${role}: ${PRINT_TYPE_SCALE[role]};`,
).join("\n");

export const MAX_PAGES = 2;

const root = fileURLToPath(new URL("..", import.meta.url));
const resumeTsPath = join(root, "src/data/resume.ts");

export async function loadResumeData() {
  const resume = await import(pathToFileURL(resumeTsPath).href);
  return {
    SITE: resume.SITE,
    resumeRevisionDate: resume.resumeRevisionDate,
    basics: resume.basics,
    skills: resume.skills,
    projects: resume.projects,
    work: resume.work,
    education: resume.education,
    awards: resume.awards,
  };
}

/** Résumé projects in ranking order: the same rule as src/lib/resume-order.ts. */
export function rankProjectsForResume(projects) {
  const catalogDir = join(root, "src/data/catalog");
  const listed = catalogFileNames(catalogDir).map((f) => {
    const e = JSON.parse(readFileSync(join(catalogDir, f), "utf8"));
    return {
      slug: e.slug,
      displayName: e.curated.displayName,
      parentSlug: e.curated.parentSlug,
      era: e.curated.era,
    };
  });
  const snapshot = JSON.parse(readFileSync(join(root, "src/data/ranking-snapshot.json"), "utf8"));
  const ranked = buildRanking(listed, { snapshot, pins: RANKING_PINS, pinCount: DEFAULT_PIN_COUNT });
  return orderByRank(projects, (p) => p.slugs, ranked);
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function linkifyInlineUrls(escapedText) {
  return escapedText.replace(
    /\b((?:luke-the-duke\.com|github\.com\/duketopceo)(?:\/[A-Za-z0-9_.-]+)?)/g,
    '<a href="https://$1">$1</a>',
  );
}

function displayUrl(url) {
  return url.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "");
}

export function buildHtml(data, { email, phone }) {
  const { basics, skills, projects, work, education, awards, resumeRevisionDate } = data;

  const contactParts = [];
  contactParts.push(
    `${escapeHtml(basics.location.city)}, ${escapeHtml(basics.location.region)} (Remote US)`,
  );
  if (phone) contactParts.push(escapeHtml(phone));
  contactParts.push(
    `<a href="mailto:${escapeHtml(email)}">${escapeHtml(email)}</a>`,
  );
  for (const p of basics.profiles) {
    contactParts.push(
      `<a href="${escapeHtml(p.url)}">${escapeHtml(displayUrl(p.url))}</a>`,
    );
  }

  const skillsHtml = skills
    .map(
      (s) =>
        `<li><strong>${escapeHtml(s.name)}:</strong> ${escapeHtml(s.detail)}</li>`,
    )
    .join("\n");

  const projectsHtml = projects
    .map((p) => {
      const bullets = [p.description, ...p.highlights]
        .filter(Boolean)
        .map((h) => `<li>${linkifyInlineUrls(escapeHtml(h))}</li>`)
        .join("");
      const nameHtml = p.url
        ? `<a href="${escapeHtml(p.url)}" class="proj-link">${escapeHtml(p.name)}</a>`
        : escapeHtml(p.name);
      return `
      <div class="proj">
        <div class="proj-head">
          <span class="proj-name">${nameHtml}</span>
          <span class="proj-stack">${escapeHtml(p.stack.join(" · "))}</span>
        </div>
        <ul class="bullets">${bullets}</ul>
      </div>`;
    })
    .join("\n");

  const workHtml = work
    .map((w) => {
      const bullets = w.highlights
        .map((h) => `<li>${escapeHtml(h)}</li>`)
        .join("");
      return `
      <div class="role">
        <div class="role-head">
          <div>
            <span class="role-title">${escapeHtml(w.position)}</span>
            <span class="role-company"> — ${escapeHtml(w.company)}</span>
          </div>
          <span class="role-meta">${escapeHtml(w.startDate)} – ${escapeHtml(w.endDate)} · ${escapeHtml(w.location)}</span>
        </div>
        <ul class="bullets">${bullets}</ul>
      </div>`;
    })
    .join("\n");

  const eduHtml = education
    .map(
      (e) =>
        `<div class="edu-row"><span><strong>${escapeHtml(e.studyType)} in ${escapeHtml(e.area)}</strong> — ${escapeHtml(e.institution)}</span><span class="role-meta">${escapeHtml(e.startDate)} – ${escapeHtml(e.endDate)}</span></div>`,
    )
    .join("\n");

  const awardsHtml = awards
    .map(
      (a) =>
        `<div class="award-row"><strong>${escapeHtml(a.title)}</strong> (${escapeHtml(a.date)}) — ${escapeHtml(a.summary)}</div>`,
    )
    .join("\n");

  const siteUrl = basics.url.replace(/\/$/, "");
  const revisionHtml = resumeRevisionDate
    ? `<footer class="doc-foot">
    <span>Revised <time datetime="${escapeHtml(resumeRevisionDate)}">${escapeHtml(resumeRevisionDate)}</time></span>
    <span>
      <a href="${escapeHtml(`${siteUrl}/resume`)}">Web</a> ·
      <a href="${escapeHtml(`${siteUrl}/resume.json`)}">JSON</a> ·
      <a href="${escapeHtml(`${siteUrl}/resume.md`)}">Markdown</a>
    </span>
  </footer>`
    : "";

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>${escapeHtml(basics.name)} — Resume</title>
<style>
  :root {
${printTypeTokens}
  }
  @page {
    size: Letter;
    margin: 0.28in 0.38in;
  }
  * {
    box-sizing: border-box;
    margin: 0;
    padding: 0;
  }
  html, body {
    font-family: ${SELF_CONTAINED_FONT_STACKS.body};
    color: #111111;
    background: #ffffff;
    font-size: var(--text-base);
    line-height: 1.22;
    -webkit-font-smoothing: antialiased;
    print-color-adjust: exact;
    -webkit-print-color-adjust: exact;
  }
  a {
    color: #111111;
    text-decoration: none;
  }
  header {
    border-bottom: 1.5px solid #333333;
    padding-bottom: 4px;
    margin-bottom: 5px;
  }
  .name {
    font-size: var(--text-3xl);
    font-weight: 800;
    letter-spacing: 0.02em;
    color: #111111;
    line-height: 1.05;
    text-transform: uppercase;
  }
  .headline {
    font-size: var(--text-xl);
    font-weight: 700;
    color: #222222;
    margin-top: 1.5px;
  }
  .contact {
    font-size: var(--text-sm);
    color: #555555;
    margin-top: 1.5px;
  }
  .summary {
    font-size: var(--text-base);
    line-height: 1.22;
    color: #222222;
    margin-bottom: 5px;
  }
  section {
    margin-top: 5px;
  }
  .sec-title {
    font-size: var(--text-base);
    font-weight: 800;
    text-transform: uppercase;
    letter-spacing: 0.07em;
    color: #111111;
    border-bottom: 0.75px solid #cccccc;
    padding-bottom: 1px;
    margin-bottom: 3px;
  }
  .skills-list {
    list-style: disc;
    padding-left: 12px;
  }
  .skills-list li {
    margin-bottom: 1.5px;
    font-size: var(--text-sm);
    line-height: 1.2;
  }
  .proj {
    margin-bottom: 3.5px;
  }
  .proj-head {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
    gap: 8px;
  }
  .proj-name {
    font-weight: 700;
    font-size: var(--text-lg);
    color: #111111;
  }
  .proj-link {
    color: #111111;
    text-decoration: none;
  }
  .proj-stack {
    font-size: var(--text-xs);
    color: #555555;
    white-space: nowrap;
  }
  .bullets {
    list-style: disc;
    padding-left: 12px;
    margin-top: 1px;
  }
  .bullets li {
    font-size: var(--text-sm);
    line-height: 1.19;
    color: #222222;
    margin-bottom: 1px;
  }
  .role {
    margin-bottom: 3.5px;
  }
  .role-head {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
    gap: 8px;
  }
  .role-title {
    font-weight: 700;
    font-size: var(--text-lg);
    color: #111111;
  }
  .role-company {
    font-weight: 600;
    font-size: var(--text-base);
    color: #333333;
  }
  .role-meta {
    font-size: var(--text-xs);
    color: #555555;
    white-space: nowrap;
  }
  .edu-row {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
    font-size: var(--text-sm);
    color: #222222;
    margin-bottom: 1px;
  }
  .award-row {
    font-size: var(--text-sm);
    color: #222222;
    margin-bottom: 1px;
  }
  .doc-foot {
    display: flex;
    justify-content: space-between;
    gap: 8px;
    margin-top: 6px;
    padding-top: 3px;
    border-top: 0.75px solid #cccccc;
    font-size: var(--text-xs);
    color: #555555;
  }
  .proj,
  .role {
    break-inside: avoid;
  }
  .sec-title {
    break-after: avoid;
  }
</style>
</head>
<body>
  <header>
    <div class="name">${escapeHtml(basics.name)}</div>
    <div class="headline">${escapeHtml(basics.label)} — ${escapeHtml(basics.headline)}</div>
    <div class="contact">${contactParts.join(" &nbsp;·&nbsp; ")}</div>
  </header>

  <p class="summary">${linkifyInlineUrls(escapeHtml(basics.summary))}</p>

  <section>
    <h2 class="sec-title">Technical Stack &amp; Harness Fluency</h2>
    <ul class="skills-list">
      ${skillsHtml}
    </ul>
  </section>

  <section>
    <h2 class="sec-title">Selected Agent Runtime, CLI &amp; OpenRouter Systems</h2>
    ${projectsHtml}
  </section>

  <section>
    <h2 class="sec-title">Professional Experience</h2>
    ${workHtml}
  </section>

  <section>
    <h2 class="sec-title">Education</h2>
    ${eduHtml}
  </section>

  ${
    awardsHtml
      ? `<section>
    <h2 class="sec-title">Awards</h2>
    ${awardsHtml}
  </section>`
      : ""
  }

  ${revisionHtml}
</body>
</html>`;
}

async function main() {
  const args = process.argv.slice(2);
  const outIdx = args.indexOf("--out");
  const outPath =
    outIdx > -1
      ? resolve(args[outIdx + 1])
      : join(root, "public/resume.pdf");

  const data = await loadResumeData();
  data.projects = rankProjectsForResume(data.projects);
  const email = process.env.RESUME_EMAIL || data.basics.email;
  const phone = process.env.RESUME_PHONE || "";

  const html = buildHtml(data, { email, phone });
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    await page.setContent(html, { waitUntil: "networkidle" });
    const pdfBuffer = await page.pdf({
      format: "Letter",
      printBackground: true,
      preferCSSPageSize: true,
    });
    const pages = (pdfBuffer.toString("latin1").match(/\/Type\s*\/Page[^s]/g) ?? []).length;
    if (pages < 1 || pages > MAX_PAGES) {
      throw new Error(`resume PDF is ${pages} pages; expected 1 to ${MAX_PAGES}`);
    }
    writeFileSync(outPath, pdfBuffer);
    console.log(`Wrote ${outPath} (${pdfBuffer.length} bytes)`);
  } finally {
    await browser.close();
  }
}

const isDirectRun =
  process.argv[1] &&
  import.meta.url === pathToFileURL(resolve(process.argv[1])).href;

if (isDirectRun) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
