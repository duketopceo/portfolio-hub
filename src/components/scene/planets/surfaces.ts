import type { PlanetSurface } from "@/lib/planet-spec";

/**
 * One GLSL snippet per surface type. Each defines
 *
 *   vec3 surfaceColor(vec3 p, out float height)
 *
 * `p` is the unit direction in the planet's own (spinning) frame, so features
 * rotate with the body; `height` feeds the screen-space bump in the shared
 * fragment shader (scaled by BUMP). Colours come from the spec palette
 * uniforms uLow / uMid / uHigh and noise from uSeed. Adding a surface type
 * means adding a snippet here and its name to PLANET_SURFACES.
 */

const ramp = /* glsl */ `
vec3 ramp3(float t) {
  t = clamp(t, 0.0, 1.0);
  return t < 0.5 ? mix(uLow, uMid, t * 2.0) : mix(uMid, uHigh, (t - 0.5) * 2.0);
}
`;

export const SURFACE_GLSL: Record<PlanetSurface, string> = {
  // Banded gas giant: latitude stripes warped by turbulence, one storm.
  gas: /* glsl */ `
${ramp}
#define BUMP 0.0
vec3 surfaceColor(vec3 p, out float height) {
  float warp = fbm(p * vec3(2.4, 3.2, 2.4) + uSeed, 4);
  float lat = p.y + warp * 0.12;
  float broad = 0.5 + 0.5 * sin(lat * 15.0 + uSeed);
  float fine = 0.5 + 0.5 * sin(lat * 31.0 + uSeed * 2.0 + warp * 3.0);
  float t = clamp(0.6 * broad + 0.28 * fine + 0.3 * warp + 0.06, 0.0, 1.0);
  vec3 c = ramp3(t);
  vec3 sc = normalize(vec3(cos(uSeed), -0.28, sin(uSeed)));
  float sd = length((p - sc) * vec3(1.0, 2.6, 1.0));
  c = mix(c, mix(uHigh, uLow, 0.3), (1.0 - smoothstep(0.07, 0.2, sd)) * 0.65);
  height = 0.0;
  return c;
}
`,

  // Rocky: mottled mid-frequency relief with ridged detail.
  rocky: /* glsl */ `
${ramp}
#define BUMP 0.55
vec3 surfaceColor(vec3 p, out float height) {
  vec3 q = p * 2.3 + uSeed;
  float h = fbm(q, 5);
  float ridge = 1.0 - abs(snoise(q * 2.7));
  height = h * 0.7 + ridge * ridge * 0.3;
  float t = smoothstep(-0.55, 0.6, h) * 0.8 + ridge * 0.15;
  return ramp3(t);
}
`,

  // Cratered: cellular craters at two scales over a dusty base.
  cratered: /* glsl */ `
${ramp}
#define BUMP 1.1
vec3 surfaceColor(vec3 p, out float height) {
  float base = fbm(p * 2.8 + uSeed, 4);
  float big = craterField(p, 2.4, uSeed);
  float small = craterField(p + 3.1, 6.2, uSeed + 5.0);
  height = big * 0.9 + small * 0.45 + base * 0.12;
  float t = 0.5 + base * 0.55 + big * 0.28 + small * 0.12;
  return ramp3(t);
}
`,

  // Ice: smooth pale body, fine fracture lines, brighter poles.
  ice: /* glsl */ `
${ramp}
#define BUMP 0.2
vec3 surfaceColor(vec3 p, out float height) {
  float n = fbm(p * 2.0 + uSeed, 4);
  vec3 q = p * 4.2 + vec3(n * 0.9) + uSeed;
  float crack = 1.0 - abs(snoise(q));
  float line = smoothstep(0.92, 0.995, crack);
  float cap = smoothstep(0.62, 0.95, abs(p.y) + n * 0.12);
  float t = 0.55 + n * 0.4 + cap * 0.35;
  vec3 c = ramp3(t);
  c = mix(c, uLow, line * 0.55);
  height = -line * 0.4 + n * 0.08;
  return c;
}
`,

  // Terrain: continents over ocean, elevation colouring, polar caps.
  terrain: /* glsl */ `
${ramp}
#define BUMP 0.5
vec3 surfaceColor(vec3 p, out float height) {
  float h = fbm(p * 1.5 + uSeed, 5);
  float sea = 0.04;
  float land = smoothstep(sea - 0.015, sea + 0.02, h);
  float elev = clamp((h - sea) / 0.7, 0.0, 1.0);
  vec3 ocean = mix(uLow, uMid, 0.05 + 0.22 * smoothstep(-0.6, sea, h));
  vec3 ground = ramp3(0.5 + elev * 0.6);
  vec3 c = mix(ocean, ground, land);
  float cap = smoothstep(0.78, 0.94, abs(p.y) + h * 0.1);
  c = mix(c, uHigh, cap * 0.85);
  height = land * (elev * 0.9 + 0.1);
  return c;
}
`,

  // Survey instrument: a dark body etched with a latitude/longitude
  // graticule, tick marks on the equator, and one bright sweep meridian.
  scan: /* glsl */ `
${ramp}
#define BUMP 0.22
vec3 surfaceColor(vec3 p, out float height) {
  float grain = fbm(p * 3.4 + uSeed, 4);
  float lat = asin(clamp(p.y, -1.0, 1.0));
  float lon = atan(p.z, p.x);
  float latLine = 1.0 - smoothstep(0.0, 0.045, abs(sin(lat * 8.0)));
  float merLine = 1.0 - smoothstep(0.0, 0.05, abs(sin(lon * 6.0)) * cos(lat));
  float grid = max(latLine, merLine);
  float eq = 1.0 - smoothstep(0.025, 0.07, abs(lat));
  float ticks = eq * smoothstep(0.35, 0.65, abs(sin(lon * 24.0)));
  float sweep = 1.0 - smoothstep(0.0, 0.09, abs(atan(sin(lon - uSeed), cos(lon - uSeed))));
  sweep *= 1.0 - smoothstep(0.05, 0.95, abs(lat));
  vec3 body = mix(uLow, uMid, 0.16 + 0.34 * grain);
  vec3 c = mix(body, uHigh, clamp(grid * 0.7 + ticks * 0.55, 0.0, 1.0));
  c = mix(c, uHigh, sweep * 0.9);
  height = grid * 0.3 + ticks * 0.35 + sweep * 0.25 + grain * 0.1;
  return c;
}
`,

  // Circuit board: a near-black shell carrying grid-aligned conductive
  // traces, with bright solder nodes where traces meet cell corners.
  circuit: /* glsl */ `
${ramp}
#define BUMP 0.65
vec3 surfaceColor(vec3 p, out float height) {
  vec3 q = p * 5.5 + uSeed * 0.11;
  vec3 cell = floor(q);
  vec3 f = fract(q);
  vec3 axis = abs(f - 0.5);
  vec3 boundary = smoothstep(0.43, 0.5, axis);
  vec3 present = step(0.42, hash33(cell + 7.3));
  float lines = max(
    boundary.y * boundary.z * present.x,
    max(boundary.z * boundary.x * present.y, boundary.x * boundary.y * present.z)
  );
  float nodes = smoothstep(0.12, 0.03, length(vec3(0.5) - axis));
  nodes *= step(0.55, hash33(cell + 13.1).x);
  float board = fbm(p * 4.0 + uSeed, 3);
  vec3 base = mix(uLow, uMid, 0.12 + 0.24 * board);
  vec3 c = mix(base, uHigh, clamp(lines * 0.85 + nodes * 0.95, 0.0, 1.0));
  height = lines * 0.5 + nodes * 0.65 + board * 0.1;
  return c;
}
`,

  // Hull plating: cellular panels separated by seams, each panel a slightly
  // different tone with fine wear and a riveted edge.
  plates: /* glsl */ `
${ramp}
#define BUMP 1.0
vec3 surfaceColor(vec3 p, out float height) {
  vec3 q = p * 3.2 + uSeed * 0.07;
  vec3 ip = floor(q + 0.5);
  float f1 = 8.0;
  float f2 = 8.0;
  vec3 tone = vec3(0.0);
  for (int i = -1; i <= 1; i++) {
    for (int j = -1; j <= 1; j++) {
      for (int k = -1; k <= 1; k++) {
        vec3 g = vec3(float(i), float(j), float(k));
        vec3 o = hash33(ip + g + uSeed);
        vec3 centre = ip + g + o;
        float d = length(centre - q);
        if (d < f1) {
          f2 = f1;
          f1 = d;
          tone = o;
        } else if (d < f2) {
          f2 = d;
        }
      }
    }
  }
  float seam = 1.0 - smoothstep(0.02, 0.09, f2 - f1);
  float wear = fbm(p * 6.0 + uSeed, 4);
  vec3 panel = mix(uLow, uMid, 0.22 + 0.55 * tone.x + wear * 0.1);
  vec3 c = mix(panel, uHigh, seam * 0.8);
  float rivet = smoothstep(0.1, 0.02, abs(fract(wear * 17.0) - 0.5));
  c = mix(c, uHigh, rivet * (1.0 - seam) * 0.22);
  height = (1.0 - seam) * (0.25 + 0.15 * tone.y) - seam * 0.3;
  return c;
}
`,
};
