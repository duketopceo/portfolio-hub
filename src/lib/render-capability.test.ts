import { describe, expect, it } from "vitest";
import {
  framePolicy,
  isNamedSoftwareRenderer,
  planetQuality,
  sceneDprCap,
  shouldSkipScene,
  shouldUseShader,
} from "./render-capability";

describe("shouldUseShader", () => {
  it("is false for llvmpipe, SwiftShader and generic software renderers", () => {
    expect(
      shouldUseShader(
        "ANGLE (Mesa, llvmpipe (LLVM 19.1.0, 128 bits), OpenGL 4.5)"
      )
    ).toBe(false);
    expect(
      shouldUseShader(
        "ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero)), SwiftShader driver)"
      )
    ).toBe(false);
    expect(shouldUseShader("Microsoft Basic Render Driver (software)")).toBe(
      false
    );
    expect(shouldUseShader("LLVMPIPE")).toBe(false);
  });

  it("is false for the Windows WARP rasteriser", () => {
    expect(shouldUseShader("ANGLE (Microsoft, Microsoft Basic Render Driver Direct3D11 vs_5_0 ps_5_0, D3D11)")).toBe(false);
  });

  it("is true for a typical GPU renderer string", () => {
    expect(shouldUseShader("Apple M1 Max")).toBe(true);
    expect(
      shouldUseShader(
        "ANGLE (NVIDIA, NVIDIA GeForce RTX 3060 Direct3D11 vs_5_0 ps_5_0, D3D11)"
      )
    ).toBe(true);
  });

  it("is false when the renderer cannot be identified", () => {
    expect(shouldUseShader(null)).toBe(false);
    expect(shouldUseShader("")).toBe(false);
  });
});

describe("framePolicy", () => {
  const dpr: [number, number] = [1, 1.5];
  it.each([
    { inView: true, software: false, expected: { frameloop: "always", dpr, antialias: true, throttle: false } },
    { inView: false, software: false, expected: { frameloop: "never", dpr, antialias: true, throttle: false } },
    { inView: true, software: true, expected: { frameloop: "demand", dpr: 1, antialias: false, throttle: true } },
    { inView: false, software: true, expected: { frameloop: "never", dpr: 1, antialias: false, throttle: false } },
  ])("inView=$inView software=$software", ({ inView, software, expected }) => {
    expect(framePolicy({ inView, software, dpr })).toEqual(expected);
  });
});

describe("planetQuality", () => {
  it("is full only for a fine pointer with known memory above 4 GB", () => {
    expect(planetQuality({ coarsePointer: false, deviceMemory: 8 })).toBe("full");
    expect(planetQuality({ coarsePointer: false, deviceMemory: 32 })).toBe("full");
  });

  it("is lite for touch, unknown memory, and 4 GB or less", () => {
    expect(planetQuality({ coarsePointer: true, deviceMemory: 8 })).toBe("lite");
    expect(planetQuality({ coarsePointer: false })).toBe("lite");
    expect(planetQuality({ coarsePointer: false, deviceMemory: 4 })).toBe("lite");
    expect(planetQuality({ coarsePointer: false, deviceMemory: 3 })).toBe("lite");
  });
});

describe("shouldSkipScene", () => {
  it("skips for Save-Data and memory at or below 2 GB", () => {
    expect(shouldSkipScene({ saveData: true })).toBe(true);
    expect(shouldSkipScene({ saveData: false, deviceMemory: 2 })).toBe(true);
    expect(shouldSkipScene({ saveData: false, deviceMemory: 1 })).toBe(true);
    expect(shouldSkipScene({ saveData: false, deviceMemory: 4 })).toBe(false);
    expect(shouldSkipScene({ saveData: false })).toBe(false);
  });

  it("skips when WebGL cannot be created", () => {
    expect(shouldSkipScene({ saveData: false, webgl: "none" })).toBe(true);
    expect(shouldSkipScene({ saveData: false, webglAvailable: false })).toBe(true);
    expect(shouldSkipScene({ saveData: false, webgl: "gpu" })).toBe(false);
    expect(shouldSkipScene({ saveData: false, webgl: "software" })).toBe(false);
  });

  it("skips when the host reports a first-frame timeout", () => {
    expect(shouldSkipScene({ saveData: false, firstFrameTimedOut: true })).toBe(true);
    expect(shouldSkipScene({ saveData: false, firstFrameTimedOut: false })).toBe(false);
  });

  it("never skips merely because memory is unknown", () => {
    expect(shouldSkipScene({ saveData: false, deviceMemory: undefined })).toBe(false);
  });
});

describe("isNamedSoftwareRenderer", () => {
  it("is true only for llvmpipe, SwiftShader and softpipe", () => {
    expect(isNamedSoftwareRenderer("ANGLE (Mesa, llvmpipe (LLVM 19.1.0, 128 bits), OpenGL 4.5)")).toBe(true);
    expect(isNamedSoftwareRenderer("ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero)), SwiftShader driver)")).toBe(true);
    expect(isNamedSoftwareRenderer("softpipe")).toBe(true);
  });
  it("starts live for Apple, discrete and unknown renderer strings", () => {
    expect(isNamedSoftwareRenderer("Apple M1 Max")).toBe(false);
    expect(isNamedSoftwareRenderer("ANGLE (Apple, ANGLE Metal Renderer: Apple M2, Unspecified Version)")).toBe(false);
    expect(isNamedSoftwareRenderer("Mali-G78")).toBe(false);
    // Asahi Linux, a real GPU through Mesa (reported on the owner's machine).
    expect(isNamedSoftwareRenderer("ANGLE (Mesa, Apple M1 Max (G13C C0), OpenGL ES 3.2)")).toBe(false);
    expect(isNamedSoftwareRenderer(null)).toBe(false);
    expect(isNamedSoftwareRenderer("")).toBe(false);
  });
});

describe("sceneDprCap", () => {
  it("caps lite at CSS resolution and full at a light supersample", () => {
    expect(sceneDprCap("lite")).toEqual([1, 1]);
    expect(sceneDprCap("full")).toEqual([1, 1.25]);
  });
});
