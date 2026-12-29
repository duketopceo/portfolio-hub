import { describe, expect, it } from "vitest";
import { isNamedSoftwareRenderer } from "./render-capability";
import {
  parseCosmosOverride,
  parseTierPin,
  pickCosmosMode,
  pickNavigatorMode,
} from "./cosmos-mode";

const base = {
  reducedMotion: false,
  webgl: "gpu",
  saveData: false,
  deviceMemory: 8,
} as const;

describe("pickCosmosMode on Asahi (Mesa Apple M1 Max)", () => {
  it("is live for a real GPU through Mesa, with and without the override", () => {
    const webgl = isNamedSoftwareRenderer("ANGLE (Mesa, Apple M1 Max (G13C C0), OpenGL ES 3.2)") ? "software" : "gpu";
    const input = { reducedMotion: false, webgl, saveData: false, deviceMemory: 32 } as const;
    expect(pickCosmosMode(input)).toBe("live");
    expect(pickCosmosMode({ ...input, override: "live" })).toBe("live");
  });
});

describe("pickCosmosMode", () => {
  it("is live only for known memory above 4 GB", () => {
    expect(pickCosmosMode(base)).toBe("live");
    expect(pickCosmosMode({ ...base, deviceMemory: 32 })).toBe("live");
  });

  it.each([
    ["4 GB", { ...base, deviceMemory: 4 }],
    ["3 GB", { ...base, deviceMemory: 3 }],
    ["unknown memory", { ...base, deviceMemory: undefined }],
  ])("uses a static starfield for %s", (_name, input) => {
    expect(pickCosmosMode(input)).toBe("static");
  });

  it.each([
    ["reduced motion", { ...base, reducedMotion: true }],
    ["no WebGL", { ...base, webgl: "none" as const }],
    ["software rasteriser", { ...base, webgl: "software" as const }],
    ["Save-Data", { ...base, saveData: true }],
    ["2 GB device", { ...base, deviceMemory: 2 }],
  ])("is static for %s", (_name, input) => {
    expect(pickCosmosMode(input)).toBe("static");
  });

  it("override static always wins", () => {
    expect(pickCosmosMode({ ...base, override: "static" })).toBe("static");
  });

  it("override live cannot upgrade unknown or low memory to a live starfield", () => {
    expect(pickCosmosMode({ ...base, webgl: "software", override: "live" })).toBe("live");
    expect(
      pickCosmosMode({ ...base, deviceMemory: undefined, override: "live" })
    ).toBe("static");
    expect(pickCosmosMode({ ...base, deviceMemory: 4, override: "live" })).toBe("static");
    expect(pickCosmosMode({ ...base, deviceMemory: 2, override: "live" })).toBe("static");
    expect(pickCosmosMode({ ...base, saveData: true, override: "live" })).toBe("static");
  });

  it("override live never beats reduced motion or no WebGL", () => {
    expect(pickCosmosMode({ ...base, reducedMotion: true, override: "live" })).toBe("static");
    expect(pickCosmosMode({ ...base, webgl: "none", override: "live" })).toBe("static");
  });
});

describe("pickNavigatorMode", () => {
  it("is full only for known memory above 4 GB", () => {
    expect(pickNavigatorMode(base)).toBe("full");
    expect(pickNavigatorMode({ ...base, deviceMemory: 32 })).toBe("full");
  });

  it("is lite for known memory above 2 GB through 4 GB", () => {
    expect(pickNavigatorMode({ ...base, deviceMemory: 4 })).toBe("lite");
    expect(pickNavigatorMode({ ...base, deviceMemory: 3 })).toBe("lite");
  });

  it("is lite when deviceMemory is unavailable", () => {
    expect(pickNavigatorMode({ ...base, deviceMemory: undefined })).toBe("lite");
  });

  it("is lite on software GL with usable memory", () => {
    expect(pickNavigatorMode({ ...base, webgl: "software" })).toBe("lite");
  });

  it.each([
    ["reduced motion", { ...base, reducedMotion: true }],
    ["no WebGL", { ...base, webgl: "none" as const }],
    ["Save-Data", { ...base, saveData: true }],
    ["2 GB device", { ...base, deviceMemory: 2 }],
  ])("creates no navigator canvas for %s", (_name, input) => {
    expect(pickNavigatorMode(input)).toBe("static");
  });

  it("does not let the live override bypass hard canvas gates", () => {
    expect(
      pickNavigatorMode({ ...base, deviceMemory: 4, override: "live" })
    ).toBe("lite");
    expect(
      pickNavigatorMode({ ...base, deviceMemory: undefined, override: "live" })
    ).toBe("lite");
    expect(pickNavigatorMode({ ...base, saveData: true, override: "live" })).toBe(
      "static"
    );
  });
});

describe("parseCosmosOverride", () => {
  it("accepts live and static only", () => {
    expect(parseCosmosOverride("?cosmos=live")).toBe("live");
    expect(parseCosmosOverride("?a=1&cosmos=static")).toBe("static");
    expect(parseCosmosOverride("?cosmos=bogus")).toBeNull();
    expect(parseCosmosOverride("")).toBeNull();
  });
});

describe("parseTierPin", () => {
  it("is true only for cosmos-tier=pin", () => {
    expect(parseTierPin("?cosmos=live&cosmos-tier=pin")).toBe(true);
    expect(parseTierPin("?cosmos-tier=auto")).toBe(false);
    expect(parseTierPin("")).toBe(false);
  });
});
