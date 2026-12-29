export const TYPE_SCALE_ROLES = [
  "xs",
  "sm",
  "base",
  "lg",
  "xl",
  "2xl",
  "3xl",
  "hero",
] as const;

export type TypeScaleRole = (typeof TYPE_SCALE_ROLES)[number];

type RoleMap<T> = Record<TypeScaleRole, T>;

/** CSS role references for inline styles in the normal document. */
export const TYPE_SCALE = {
  xs: "var(--text-xs)",
  sm: "var(--text-sm)",
  base: "var(--text-base)",
  lg: "var(--text-lg)",
  xl: "var(--text-xl)",
  "2xl": "var(--text-2xl)",
  "3xl": "var(--text-3xl)",
  hero: "var(--text-hero)",
} as const satisfies RoleMap<string>;

/** Literal counterparts for self-contained HTML that cannot read CSS variables. */
export const TYPE_SCALE_REM = {
  xs: "0.75rem",
  sm: "0.875rem",
  base: "1rem",
  lg: "1.125rem",
  xl: "1.5rem",
  "2xl": "2rem",
  "3xl": "2.5rem",
  hero: "clamp(2.75rem, 1rem + 8vw, 6.5rem)",
} as const satisfies RoleMap<string>;

/** Fixed-pixel counterparts for image renderers that do not implement clamp(). */
export const TYPE_SCALE_PX = {
  xs: 12,
  sm: 14,
  base: 16,
  lg: 18,
  xl: 24,
  "2xl": 32,
  "3xl": 40,
  hero: 96,
} as const satisfies RoleMap<number>;

/** Print keeps the same eight roles with a compact Letter-page scale. */
export const PRINT_TYPE_SCALE = {
  xs: "7.25pt",
  sm: "7.65pt",
  base: "7.8pt",
  lg: "8pt",
  xl: "8.4pt",
  "2xl": "12pt",
  "3xl": "16pt",
  hero: "16pt",
} as const satisfies RoleMap<string>;

/** Self-contained surfaces cannot resolve the next/font CSS variables. */
export const SELF_CONTAINED_FONT_STACKS = {
  display: "'Archivo', 'Helvetica Neue', Helvetica, Arial, sans-serif",
  body: "'Archivo', 'Helvetica Neue', Helvetica, Arial, sans-serif",
  mono: "'JetBrains Mono', 'Source Code Pro', Menlo, monospace",
} as const;

export type TypeScaleConstant =
  | typeof TYPE_SCALE
  | typeof TYPE_SCALE_REM
  | typeof TYPE_SCALE_PX
  | typeof PRINT_TYPE_SCALE;