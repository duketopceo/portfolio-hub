"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { easing } from "maath";
import * as THREE from "three";
import { fitScaleForOrbit } from "@/components/scene/orbit-layout";
import type { PlanetQuality } from "@/components/scene/planets/Planet";

/** Camera + lighting rig: stage fit, pointer parallax and the star. */

/** Star position in the orbit group's frame: above the map's centre and a
 *  little toward the camera, so near-side bodies are not fully backlit. */
export const STAR_POSITION = new THREE.Vector3(0, 8, 2);

const StarContext = createContext<{ current: THREE.Object3D | null } | null>(null);

/** Ref to the Object3D that marks the star (read its world position). */
export function useStar() {
  return useContext(StarContext);
}

/**
 * The scene's lighting, kept independent from the legacy orbit composition so
 * the capability scene can use the same key/ambient setup. Custom planet
 * shaders read the star's world position from `useStar()`; standard-material
 * moons are lit by these lights.
 */
export function SceneLighting({
  position = STAR_POSITION,
  intensity = 3.2,
  ambientIntensity = 0.35,
  color = "#FFFFFF",
  ambientColor = "#D0D0D0",
}: {
  position?: THREE.Vector3;
  intensity?: number;
  ambientIntensity?: number;
  color?: string;
  ambientColor?: string;
}) {
  return (
    <>
      <pointLight position={position} intensity={intensity} decay={0} color={color} />
      <ambientLight intensity={ambientIntensity} color={ambientColor} />
    </>
  );
}

/**
 * The one key light for a legacy orbit. It marks the star position for the
 * custom shaders and supplies the same lighting as {@link SceneLighting}.
 */
export function Star({ children }: { children: ReactNode }) {
  const ref = useRef<THREE.Object3D | null>(null);
  return (
    <StarContext.Provider value={ref}>
      <group ref={ref} position={STAR_POSITION} />
      <SceneLighting />
      {children}
    </StarContext.Provider>
  );
}

/**
 * One unit sphere shared by every planet in a scene, cached by quality so
 * remounts and separate consumers reuse the same GPU resource. Consumers
 * should mark meshes `dispose={null}` so R3F does not tear down the cache.
 */
const sphereCache = new Map<PlanetQuality, THREE.SphereGeometry>();

export function sharedSphereGeometry(quality: PlanetQuality): THREE.SphereGeometry {
  const cached = sphereCache.get(quality);
  if (cached) return cached;
  const geometry =
    quality === "full"
      ? new THREE.SphereGeometry(1, 96, 64)
      : new THREE.SphereGeometry(1, 56, 36);
  sphereCache.set(quality, geometry);
  return geometry;
}

/** Hook form of {@link sharedSphereGeometry}; the cache owns disposal. */
export function useSharedSphereGeometry(
  quality: PlanetQuality
): THREE.SphereGeometry {
  return useMemo(() => sharedSphereGeometry(quality), [quality]);
}

interface FitScaleRegistration {
  register: (element: HTMLElement) => () => void;
}

const FitScaleContext = createContext<FitScaleRegistration | null>(null);

/**
 * Register a DOM marker with the enclosing {@link FitScale}. The marker is
 * observed directly; its size may change as labels, web fonts, or responsive
 * content arrive. No selector polling is involved.
 */
export function useFitScaleMarker(
  ref: RefObject<HTMLElement | null>
): void {
  const registration = useContext(FitScaleContext);
  useEffect(() => {
    const element = ref.current;
    if (!element || !registration) return;
    return registration.register(element);
  }, [ref, registration]);
}

/**
 * Scales the orbit group to fit the stage — at narrow viewports the fixed
 * rem radii would push focusable markers off-screen. Shrink the whole
 * composition instead: DOM markers stay in-frame and reachable.
 *
 * The margin is measured, not guessed: registered markers can extend well
 * past the wrap's own box. `ResizeObserver` tracks marker/overlay size changes
 * (labels mount asynchronously through the Html portal, fonts can swap), so
 * the old per-frame legacy class-selector polling is gone.
 *
 * `overlay` remains optional for the legacy scene's call shape and is used
 * only as a resize signal. New scenes register their marker elements with
 * {@link useFitScaleMarker}.
 */
export function FitScale({
  rx,
  radiusY,
  marginYPx,
  paddingX = 2.5,
  overlay,
  children,
}: {
  rx: number;
  /** Optional world-space vertical extent. Omitted by legacy callers. */
  radiusY?: number;
  /** Screen-space vertical margin for markers; measured when omitted. */
  marginYPx?: number;
  /** World-space slack beyond rx; callers with tight radial art lower it. */
  paddingX?: number;
  overlay?: HTMLElement | null;
  children: ReactNode;
}) {
  const { viewport, size } = useThree();
  const [markerHalfPx, setMarkerHalfPx] = useState(0);
  const [markerHalfYPx, setMarkerHalfYPx] = useState(0);
  const markers = useRef(new Set<HTMLElement>());
  const fallbackPx = size.width > 560 ? 72 : 44;

  const measure = useCallback(() => {
    let half = 0;
    let halfY = 0;
    for (const element of markers.current) {
      half = Math.max(half, element.offsetWidth / 2 + 8);
      halfY = Math.max(halfY, element.offsetHeight / 2 + 8);
    }
    setMarkerHalfPx((current) => (Math.abs(current - half) > 0.5 ? half : current));
    setMarkerHalfYPx((current) =>
      Math.abs(current - halfY) > 0.5 ? halfY : current
    );
  }, []);

  const observe = useCallback(
    (element: HTMLElement) => {
      if (typeof ResizeObserver === "undefined") return () => {};
      const ro = new ResizeObserver(measure);
      ro.observe(element);
      return () => ro.disconnect();
    },
    [measure]
  );

  const register = useCallback(
    (element: HTMLElement) => {
      markers.current.add(element);
      measure();
      const disconnect = observe(element);
      return () => {
        disconnect();
        markers.current.delete(element);
        measure();
      };
    },
    [measure, observe]
  );

  // Re-measure when the overlay arrives or the stage changes size. The
  // overlay is optional legacy plumbing; marker refs are the primary signal.
  useEffect(() => {
    measure();
    if (!overlay) return;
    return observe(overlay);
  }, [overlay, measure, observe, size.width]);

  const registration = useMemo(() => ({ register }), [register]);
  const marginPx = Math.max(fallbackPx, markerHalfPx);
  let scale = fitScaleForOrbit({
    viewportWidth: viewport.width,
    stageWidth: size.width,
    radiusX: rx + paddingX,
    marginPx,
  });
  if (radiusY !== undefined && radiusY > 0) {
    const safeHeight = Math.max(size.height, 1);
    const worldPerPixelY = viewport.height / safeHeight;
    // A zero-height marker has no measurable label footprint; fall back to
    // the stage default. Real markers reserve their measured half-height so
    // short pills do not inherit the larger desktop fallback.
    const measuredHalfY = markerHalfYPx > 8 ? markerHalfYPx : 0;
    const verticalMargin = marginYPx ?? (measuredHalfY || fallbackPx);
    const availableY = viewport.height / 2 - verticalMargin * worldPerPixelY;
    const scaleY = availableY / Math.max(radiusY, 0.0001);
    scale = Math.min(scale, Math.min(1, Math.max(0.2, scaleY)));
  }

  return (
    <FitScaleContext.Provider value={registration}>
      <group scale={scale}>{children}</group>
    </FitScaleContext.Provider>
  );
}

/** Subtle pointer parallax on the camera (legacy reference rig). */
export function CameraDrift() {
  const target = useRef(new THREE.Vector3()).current;
  useFrame((state, dt) => {
    target.set(state.pointer.x * 2.2, 18 + state.pointer.y * 1.4, 26);
    easing.damp3(state.camera.position, target, 0.4, dt);
    state.camera.lookAt(0, -1.5, 0);
  });
  return null;
}