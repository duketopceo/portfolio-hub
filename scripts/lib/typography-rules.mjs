export const APPROVED_TYPE_SCALE = {
  xs: "0.75rem",
  sm: "0.875rem",
  base: "1rem",
  lg: "1.125rem",
  xl: "1.5rem",
  "2xl": "2rem",
  "3xl": "2.5rem",
  hero: "clamp(2.75rem, 1rem + 8vw, 6.5rem)",
};

export const TYPE_SCALE_ROLES = Object.keys(APPROVED_TYPE_SCALE);

const tokenPath = "src/app/design-system/tokens.css";
const rolePattern = TYPE_SCALE_ROLES.join("|");
const approvedRole = new RegExp(`^--text-(?:${rolePattern})$`);
const approvedFont = /^var\(--font-(?:display|body|mono)\)$/;
const approvedSizeReference = new RegExp(
  `^var\\(--text-(?:${rolePattern})\\)(?:\\s*!important)?$`,
);
const skippedPath =
  /(?:^|\/)(?:fixtures?|[^/]*\.fixture)\//;
const skippedFile =
  /(?:\.test\.|\.fixture\.|check-design-system(?:\.test)?\.mjs$|typography-rules\.mjs$)/;

function lineOf(source, index) {
  return source.slice(0, index).split("\n").length;
}

function stripComments(source) {
  return source.replace(/\/\*[\s\S]*?\*\//g, (comment) =>
    comment.replace(/[^\n]/g, " "),
  );
}

function isSkipped(rel) {
  return skippedPath.test(rel) || skippedFile.test(rel);
}

function valueReferencesScale(value) {
  return /\bTYPE_SCALE(?:_REM|_PX)?\b/.test(value) || /\bPRINT_TYPE_SCALE\b/.test(value);
}

function checkCssFontSizes(source, rel, failures) {
  for (const match of source.matchAll(/(?:^|[;{])\s*font-size\s*:\s*([^;}\n]+)/gim)) {
    const value = match[1].trim();
    if (approvedSizeReference.test(value) || value === "inherit") continue;
    if (value.startsWith("${") && valueReferencesScale(value)) continue;
    failures.push(
      `${rel}:${lineOf(source, match.index)} raw font-size ${value}; use a type role`,
    );
  }
}

function checkTypeAssignments(source, rel, failures) {
  for (const match of source.matchAll(/--text-([a-z0-9-]+)\s*:\s*([^;}\n]+)/gim)) {
    const token = `--text-${match[1]}`;
    const value = match[2].trim();
    if (!approvedRole.test(token)) {
      failures.push(
        `${rel}:${lineOf(source, match.index)} unsupported type role ${token}`,
      );
      continue;
    }
    if (rel === tokenPath) continue;
    if (/^clamp\(/i.test(value) && !/[0-9](?:px|pt)\b/i.test(value)) continue;
    failures.push(
      `${rel}:${lineOf(source, match.index)} component type roles may only reassign a fluid clamp`,
    );
  }
}

function checkFontFamilies(source, rel, failures) {
  if (rel === tokenPath) return;
  for (const match of source.matchAll(/font-family\s*:\s*([^;}\n]+)/gim)) {
    const value = match[1].trim();
    if (approvedFont.test(value) || value === "inherit") continue;
    if (value.startsWith("${") && value.includes("SELF_CONTAINED_FONT_STACKS")) {
      continue;
    }
    failures.push(
      `${rel}:${lineOf(source, match.index)} raw font-family ${value}; use an approved font token`,
    );
  }
}

function checkInlineTypography(source, rel, failures) {
  for (const match of source.matchAll(/\bfontSize\s*:\s*([^,}\n]+)/g)) {
    const value = match[1].trim();
    if (valueReferencesScale(value)) continue;
    if (/^(["'])var\(--text-(?:xs|sm|base|lg|xl|2xl|3xl|hero)\)\1$/.test(value)) {
      continue;
    }
    if (/^(["'])inherit\1$/.test(value)) continue;
    if (value.startsWith("`") && valueReferencesScale(value)) continue;
    failures.push(
      `${rel}:${lineOf(source, match.index)} raw inline fontSize ${value}; use TYPE_SCALE`,
    );
  }

  for (const match of source.matchAll(/\bfontFamily\s*:\s*([^,}\n]+)/g)) {
    const value = match[1].trim();
    if (/\bSELF_CONTAINED_FONT_STACKS\b/.test(value)) continue;
    if (/^(["'])var\(--font-(?:display|body|mono)\)\1$/.test(value)) continue;
    if (/^(["'])inherit\1$/.test(value)) continue;
    failures.push(
      `${rel}:${lineOf(source, match.index)} raw inline fontFamily ${value}; use an approved font token`,
    );
  }

  for (const match of source.matchAll(/\bfontFamily\s*=\s*(["'])([^"']+)\1/g)) {
    const value = match[2].trim();
    if (/^var\(--font-(?:display|body|mono)\)$/.test(value) || value === "inherit") {
      continue;
    }
    failures.push(
      `${rel}:${lineOf(source, match.index)} raw SVG fontFamily ${value}; use an approved font token`,
    );
  }
}

function checkFontImports(source, rel, failures) {
  const imports = [
    ...source.matchAll(
      /(?:import\s*\(\s*|from\s*)["']next\/font(?:\/[a-z]+)?["']/g,
    ),
  ];
  if (imports.length === 0) return;
  if (rel !== "src/app/layout.tsx") {
    for (const match of imports) {
      failures.push(
        `${rel}:${lineOf(source, match.index)} next/font loading is only allowed in src/app/layout.tsx`,
      );
    }
    return;
  }

  const namedImport = /import\s*\{([^}]+)\}\s*from\s*["']next\/font\/google["']/g;
  const names = [];
  for (const match of source.matchAll(namedImport)) {
    names.push(
      ...match[1]
        .split(",")
        .map((name) => name.trim().split(/\s+as\s+/)[0])
        .filter(Boolean),
    );
  }
  const expected = ["Archivo", "JetBrains_Mono"];
  if (
    names.length !== expected.length ||
    names.some((name, index) => name !== expected[index])
  ) {
    failures.push(
      `${rel}: next/font must load exactly Archivo and JetBrains_Mono in that order`,
    );
  }
}

function checkTailwindSizes(source, rel, failures) {
  for (const match of source.matchAll(/\btext-\[([^\]]+)\]/g)) {
    if (!/[0-9](?:px|rem|em|pt)\b/i.test(match[1])) continue;
    failures.push(
      `${rel}:${lineOf(source, match.index)} arbitrary Tailwind size text-[${match[1]}]`,
    );
  }
}

function checkExternalFontLoading(source, rel, failures) {
  for (const match of source.matchAll(/@font-face\b|fonts\.googleapis\.com|fonts\.gstatic\.com/g)) {
    failures.push(
      `${rel}:${lineOf(source, match.index)} external font loading must go through the two root next/font families`,
    );
  }
}

export function checkTypographySource(source, rel) {
  if (isSkipped(rel)) return [];
  const clean = stripComments(source);
  const failures = [];
  checkCssFontSizes(clean, rel, failures);
  checkTypeAssignments(clean, rel, failures);
  checkFontFamilies(clean, rel, failures);
  checkInlineTypography(clean, rel, failures);
  checkFontImports(clean, rel, failures);
  checkTailwindSizes(clean, rel, failures);
  checkExternalFontLoading(clean, rel, failures);
  return failures;
}

export function checkTypeTokens(source, rel = tokenPath) {
  const failures = [];
  const seen = new Map();
  for (const match of source.matchAll(/--text-([a-z0-9-]+)\s*:\s*([^;}\n]+)/gim)) {
    const name = match[1];
    const value = match[2].trim().replace(/\s+/g, " ");
    if (!Object.hasOwn(APPROVED_TYPE_SCALE, name)) {
      failures.push(`${rel}:${lineOf(source, match.index)} unsupported type role --text-${name}`);
      continue;
    }
    if (seen.has(name)) {
      failures.push(`${rel}:${lineOf(source, match.index)} duplicate type role --text-${name}`);
      continue;
    }
    seen.set(name, value);
  }

  for (const [name, expected] of Object.entries(APPROVED_TYPE_SCALE)) {
    const actual = seen.get(name);
    if (actual === undefined) {
      failures.push(`${rel}: missing type role --text-${name}`);
    } else if (actual !== expected) {
      failures.push(
        `${rel}: --text-${name} must be ${expected}; received ${actual}`,
      );
    }
  }
  return failures;
}