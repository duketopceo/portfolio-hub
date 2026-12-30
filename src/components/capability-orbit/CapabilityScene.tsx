"use client";

import { Html } from "@react-three/drei";
import { useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import type { CapabilityId } from "@/data/capability-meta";
import type {
  CapabilityOrbitGroup,
  CapabilityOrbitRepository,
  SceneBodyVisual,
} from "@/lib/capability-orbit";
import { groupFocusKey, type OrbitSceneStatus } from "./orbit-interaction";
import SceneFrame, {
  useSceneOverlay,
  type SceneFrameLifecycle,
} from "@/components/scene/SceneFrame";
import {
  bodyScaleFor,
  dampValue,
  moonOffset,
  orbitLayout,
  orbitRadiiRem,
  ringScale,
  ringSegmentsFor,
  settleRingFlex,
  shouldRewriteRingGeometry,
  type OrbitSlot,
  type RingShapeCache,
  type RingShapeState,
} from "@/components/scene/orbit-layout";
import { sceneDprCap } from "@/lib/render-capability";
import {
  FitScale,
  Star,
  useSharedSphereGeometry,
} from "@/components/scene/scene-rig";
import { Planet, type PlanetQuality } from "@/components/scene/planets/Planet";
import {
  CapabilityGroupMarker,
  CapabilityMoonMarker,
  type CapabilityMarkerHandlers,
  type CapabilityPointerSample,
} from "./CapabilityMarkers";
import { moonListId } from "./RepositoryPreview";
import styles from "./capability-orbit.module.css";

/**
 * Capability scene (KTD2). It composes only U4's low-level primitives: the
 * shared SceneFrame, FitScale, Star/lighting, shared sphere, Planet and pure
 * orbit math. It never imports OrbitalScene, EnrichedProject, or the legacy
 * stack/live Moons composition.
 *
 * One rig owns camera, ring flex, planet transforms, repository-moon orbits,
 * and the DOM anchors. All per-frame work writes Three refs; React state stays
 * in the host reducer. R3F raycasting routes planet/moon surface hover and
 * clicks into those same host handlers.
 */

const ORIGIN_SLOT: OrbitSlot = {
  x: 0,
  z: 0,
  angle: 0,
  ring: 0,
  labelAbove: true,
};

/**
 * A long lens keeps every planet close to the same apparent size across the
 * tilted ring. The far camera preserves the stage framing while removing the
 * near-side distortion that forced FitScale to shrink the whole orbit.
 */
const CAMERA_ZOOM = 2.4;
const CAMERA_BASE_POSITION = { x: 0, y: 14, z: 26 } as const;
export const CAPABILITY_CAMERA_POSITION = [
  CAMERA_BASE_POSITION.x,
  CAMERA_BASE_POSITION.y * CAMERA_ZOOM,
  CAMERA_BASE_POSITION.z * CAMERA_ZOOM,
] as const;
export const CAPABILITY_CAMERA_FOV = 20;
const CAMERA_PITCH_SIN =
  CAMERA_BASE_POSITION.y /
  Math.hypot(CAMERA_BASE_POSITION.y, CAMERA_BASE_POSITION.z);
const CAMERA_PITCH_COS =
  CAMERA_BASE_POSITION.z /
  Math.hypot(CAMERA_BASE_POSITION.y, CAMERA_BASE_POSITION.z);

const BODY_RADIUS_REM = 1.75;
const SIZE_SCALE: Record<SceneBodyVisual["size"], number> = {
  xs: 0.62,
  sm: 0.78,
  md: 1,
  lg: 1.28,
  xl: 1.55,
};
const Z_INDEX_RANGE: [number, number] = [12, 4];
const BODY_ANCHOR_Z_INDEX_RANGE: [number, number] = [8, 1];
const COMPACT_RING_OUTER_CAP = 1.55;
const WIDE_RING_OUTER_CAP = 2;
const MIN_RING_INNER = 1.1;
const MARKER_ANCHOR_CLEARANCE = 0.4;

function bodyRadius(visual: SceneBodyVisual): number {
  return BODY_RADIUS_REM * SIZE_SCALE[visual.size];
}

function moonRadius(visual: SceneBodyVisual): number {
  return 0.48 + SIZE_SCALE[visual.size] * 0.22;
}

function pointerSample(event: {
  nativeEvent: { clientX: number; clientY: number; pointerType?: string };
}): CapabilityPointerSample {
  return {
    clientX: event.nativeEvent.clientX,
    clientY: event.nativeEvent.clientY,
    pointerType: event.nativeEvent.pointerType ?? "mouse",
  };
}

function isMarkerTarget(target: EventTarget | null): boolean {
  return (
    target instanceof Element &&
    target.closest("[data-orbit-group], [data-orbit-moon]") !== null
  );
}

/**
 * Responsive body/ring footprint for one capability planet. Compact stages
 * use U4's narrow body scale and cap the authored ring annulus so adjacent
 * ringed planets keep clear space. The DOM anchor is derived from the same
 * capped footprint, never from a second set of visual constants.
 */
export function capabilityGroupGeometry(
  visual: SceneBodyVisual,
  stageWidth: number,
) {
  const bodyScale = bodyScaleFor(stageWidth);
  const radius = bodyRadius(visual) * bodyScale;
  const outerCap =
    stageWidth / 16 <= 64 ? COMPACT_RING_OUTER_CAP : WIDE_RING_OUTER_CAP;
  const rings = visual.rings.map((ring) => {
    const outer = Math.min(ring.outer, outerCap);
    return {
      ...ring,
      inner: Math.min(ring.inner, Math.max(MIN_RING_INNER, outer - 0.2)),
      outer,
    };
  });
  const ringExtent = rings.reduce(
    (extent, ring) => Math.max(extent, ring.outer * radius),
    radius,
  );
  return {
    bodyScale,
    radius,
    rings,
    ringExtent,
    markerY: ringExtent + MARKER_ANCHOR_CLEARANCE * bodyScale,
  };
}

const ACTIVE_GROUP_SCALE = 1.5;
const INACTIVE_GROUP_SCALE = 0.88;
const STAGE_EDGE_MARGIN = 10;
const RING_BULGE_ALLOWANCE = 1.09;
const FIT_EDGE_CLEARANCE = 0.2;
const MOON_ORBIT_CLEARANCE = 3.2;
const MOON_ORBIT_VARIATION = 0.7;

/** Radial slack inside FitScale: room for the ring horizon, not a full pill. */
const FIT_PADDING_X = 0.65;

/** Idle orbit speed (radians/second) and its easing constants. */
const IDLE_SPIN_RATE = 0.025;
const SPIN_DAMPING = 2.2;
const FOCUS_DAMPING = 4.5;
const CAMERA_DAMPING = 4;
const PARALLAX_DAMPING = 3;
const PARALLAX_X = 2.2;
const PARALLAX_Y = 1.4;

/**
 * Effective orbit extents for FitScale. The resting composition reserves
 * space for the planets and their visible group labels only. Active moons
 * orbit inside the stage while the collision solver keeps their labels in
 * lanes, so reserving their full orbit here would shrink the idle ring into
 * a small island with empty stage around it.
 */
export function capabilityFitRadii(
  groups: readonly CapabilityOrbitGroup[],
  rx: number,
  rz: number,
  stageWidth: number,
): { rx: number; ry: number } {
  let markerRadius = 0;
  let bodyRadiusMax = 0;
  for (const group of groups) {
    const geometry = capabilityGroupGeometry(group.visual, stageWidth);
    markerRadius = Math.max(markerRadius, geometry.markerY);
    bodyRadiusMax = Math.max(bodyRadiusMax, geometry.radius);
  }
  const radialMarkerExtent = markerRadius * INACTIVE_GROUP_SCALE;
  const planeRadius =
    rz * RING_BULGE_ALLOWANCE + radialMarkerExtent + FIT_EDGE_CLEARANCE;
  // The ring lies in XZ. Only its depth axis projects vertically, and a
  // planet's crown adds its height along the camera's up vector.
  const projectedPlaneRadius = planeRadius * CAMERA_PITCH_SIN;
  const projectedBodyLift =
    bodyRadiusMax * INACTIVE_GROUP_SCALE * CAMERA_PITCH_COS;
  return {
    rx: rx * RING_BULGE_ALLOWANCE + radialMarkerExtent + FIT_EDGE_CLEARANCE,
    ry: projectedPlaneRadius + projectedBodyLift,
  };
}

export interface MarkerLaneBox {
  key: string;
  top: number;
  left: number;
  width: number;
  height: number;
}

export interface MarkerCollisionOptions {
  /** Markers the pointer already owns; preserve their current vertical offset. */
  locked?: Readonly<Record<string, number>>;
}

/**
 * Greedy compact-screen collision lanes. Markers keep their radial anchor
 * until a collision is measured; each subsequent pill takes the smallest
 * offset (0, then marker-height + gap steps toward its nearest stage edge)
 * that leaves every already-placed pill clear.
 */
export function markerCollisionLanes(
  boxes: readonly MarkerLaneBox[],
  stageHeight: number,
  gap = 4,
  options: MarkerCollisionOptions = {},
): Map<string, number> {
  const offsets = new Map<string, number>();
  const placed: Array<{
    left: number;
    right: number;
    top: number;
    bottom: number;
  }> = [];
  const lockedOffsets = options.locked ?? {};
  const lockedRects: Array<{
    left: number;
    right: number;
    top: number;
    bottom: number;
  }> = [];
  const isLocked = (key: string) =>
    Object.prototype.hasOwnProperty.call(lockedOffsets, key);

  const ordered = [...boxes].sort(
    (a, b) => a.top - b.top || a.left - b.left || a.key.localeCompare(b.key),
  );

  // A hovered group label must stay under the pointer. Seed the collision
  // field with its current offset before placing freshly revealed moons or
  // neighbouring labels around it.
  for (const box of ordered) {
    if (!isLocked(box.key)) continue;
    const offset = lockedOffsets[box.key] ?? 0;
    offsets.set(box.key, offset);
    const rect = {
      left: box.left - gap / 2,
      right: box.left + box.width + gap / 2,
      top: box.top + offset - gap / 2,
      bottom: box.top + offset + box.height + gap / 2,
    };
    placed.push(rect);
    lockedRects.push(rect);
  }

  for (const box of ordered) {
    if (isLocked(box.key)) continue;
    const step = box.height + gap;
    const towardTop = box.top + box.height / 2 < stageHeight / 2;
    const direction = towardTop ? -1 : 1;
    const candidates = [0];
    for (let index = 1; index <= boxes.length + 1; index += 1) {
      candidates.push(direction * index * step);
    }
    for (let index = 1; index <= boxes.length + 1; index += 1) {
      candidates.push(-direction * index * step);
    }
    const topEdge = STAGE_EDGE_MARGIN - box.top;
    const bottomEdge = stageHeight - STAGE_EDGE_MARGIN - box.top - box.height;
    candidates.push(towardTop ? topEdge : bottomEdge);
    candidates.push(towardTop ? bottomEdge : topEdge);
    for (const other of placed) {
      // Exact lane fits matter on compact stages: a full height+gap step can
      // straddle the only free band between two occupied labels.
      candidates.push(other.bottom + gap / 2 - box.top);
      candidates.push(other.top - box.top - box.height - gap / 2);
    }

    let fallback: number | null = null;
    let chosen = 0;
    for (const candidate of candidates) {
      const top = box.top + candidate;
      const bottom = top + box.height;
      const rect = {
        left: box.left - gap / 2,
        right: box.left + box.width + gap / 2,
        top: top - gap / 2,
        bottom: bottom + gap / 2,
      };
      const overlaps = placed.some(
        (other) =>
          rect.left < other.right &&
          rect.right > other.left &&
          rect.top < other.bottom &&
          rect.bottom > other.top,
      );
      if (overlaps) continue;
      if (fallback === null) fallback = candidate;
      if (
        top >= STAGE_EDGE_MARGIN &&
        bottom <= stageHeight - STAGE_EDGE_MARGIN
      ) {
        chosen = candidate;
        break;
      }
    }
    if (chosen === 0 && fallback !== null) chosen = fallback;
    offsets.set(box.key, chosen);
    placed.push({
      left: box.left - gap / 2,
      right: box.left + box.width + gap / 2,
      top: box.top + chosen - gap / 2,
      bottom: box.top + chosen + box.height + gap / 2,
    });
  }

  const fitsStage = ordered.every((box) => {
    const top = box.top + (offsets.get(box.key) ?? 0);
    return (
      top >= STAGE_EDGE_MARGIN &&
      top + box.height <= stageHeight - STAGE_EDGE_MARGIN
    );
  });
  if (!fitsStage) {
    // Dense compact fallback: preserve every target, name, and count while
    // guaranteeing an in-stage lane for dense active-moon states. Locked
    // markers keep their pointer position; unlocked markers pack around them.
    let cursor = STAGE_EDGE_MARGIN;
    for (const box of ordered) {
      if (isLocked(box.key)) continue;
      let top = cursor;
      for (const locked of lockedRects) {
        const overlapsHorizontally =
          box.left - gap / 2 < locked.right &&
          box.left + box.width + gap / 2 > locked.left;
        if (
          overlapsHorizontally &&
          top - gap / 2 < locked.bottom &&
          top + box.height + gap / 2 > locked.top
        ) {
          top = locked.bottom + gap;
        }
      }
      offsets.set(box.key, top - box.top);
      cursor = top + box.height + gap;
    }
  }
  return offsets;
}

export interface CapabilitySceneProps extends CapabilityMarkerHandlers {
  groups: readonly CapabilityOrbitGroup[];
  activeGroupId: CapabilityId | null;
  previewSlug: string | null;
  previewPinned: boolean;
  rovingGroupId: CapabilityId;
  interactive: boolean;
  motionPaused: boolean;
  quality: PlanetQuality;
  onStatusChange: (status: OrbitSceneStatus) => void;
  onLifecycleChange?: (lifecycle: SceneFrameLifecycle) => void;
  /** A click on empty 3D stage space (no mesh hit). */
  onSceneMissed?: () => void;
}

export default function CapabilityScene({
  groups,
  activeGroupId,
  previewSlug,
  previewPinned,
  rovingGroupId,
  interactive,
  motionPaused,
  quality,
  onStatusChange,
  onLifecycleChange,
  onSceneMissed,
  ...handlers
}: CapabilitySceneProps) {
  const [stageSurface, setStageSurface] = useState<HTMLDivElement | null>(null);
  return (
    <div ref={setStageSurface} className={styles.sceneWrap}>
      <div
        className={styles.sceneHitArea}
        data-orbit-hit-area=""
        aria-hidden="true"
      />
      <SceneFrame
        className={styles.sceneFrame}
        eventSource={stageSurface}
        onPointerMissed={(event) => {
          // Marker clicks are DOM controls. A label over empty stage has no
          // mesh hit and must not dismiss the preview before its click runs.
          if (isMarkerTarget(event.target)) return;
          onSceneMissed?.();
        }}
        camera={{
          position: [
            CAPABILITY_CAMERA_POSITION[0],
            CAPABILITY_CAMERA_POSITION[1],
            CAPABILITY_CAMERA_POSITION[2],
          ],
          fov: CAPABILITY_CAMERA_FOV,
          near: 0.1,
          far: 400,
        }}
        dpr={sceneDprCap(quality)}
        preserveDrawingBuffer={false}
        powerPreference={quality === "full" ? "default" : "low-power"}
        onStatusChange={onStatusChange}
        onLifecycleChange={onLifecycleChange}
      >
        <CapabilityRig
          groups={groups}
          activeGroupId={activeGroupId}
          previewSlug={previewSlug}
          previewPinned={previewPinned}
          rovingGroupId={rovingGroupId}
          interactive={interactive}
          motionPaused={motionPaused}
          quality={quality}
          handlers={handlers}
        />
      </SceneFrame>
    </div>
  );
}

function CapabilityRig({
  groups,
  activeGroupId,
  previewSlug,
  previewPinned,
  rovingGroupId,
  interactive,
  motionPaused,
  quality,
  handlers,
}: {
  groups: readonly CapabilityOrbitGroup[];
  activeGroupId: CapabilityId | null;
  previewSlug: string | null;
  previewPinned: boolean;
  rovingGroupId: CapabilityId;
  interactive: boolean;
  motionPaused: boolean;
  quality: PlanetQuality;
  handlers: CapabilityMarkerHandlers;
}) {
  const overlay = useSceneOverlay();
  const size = useThree((state) => state.size);
  const { rx, ry: rz } = useMemo(() => orbitRadiiRem(size.width), [size.width]);
  const slots = useMemo(
    () => orbitLayout(groups.length, rx, rz),
    [groups.length, rx, rz],
  );
  const sphere = useSharedSphereGeometry(quality);
  const activeIndex = groups.findIndex((group) => group.id === activeGroupId);
  const activeGroup = activeIndex >= 0 ? groups[activeIndex] : undefined;
  const activeGeometry = activeGroup
    ? capabilityGroupGeometry(activeGroup.visual, size.width)
    : null;
  const fitRadii = useMemo(
    () => capabilityFitRadii(groups, rx, rz, size.width),
    [groups, rx, rz, size.width],
  );

  const groupRefs = useRef<(THREE.Group | null)[]>([]);
  const labelRefs = useRef<(THREE.Group | null)[]>([]);
  const groupMarkerElements = useRef(new Map<string, HTMLDivElement>());
  const lastCollisionActiveRef = useRef<CapabilityId | null | undefined>(
    undefined,
  );
  const moonRefs = useRef<(THREE.Group | null)[]>([]);
  const ringRef = useRef<THREE.LineLoop | null>(null);
  const rig = useRef({
    focus: 0,
    flex: 0,
    spin: 0,
    spinRate: IDLE_SPIN_RATE,
    orbitTime: 0,
    parallaxX: 0,
    parallaxY: 0,
  });
  const cameraTarget = useMemo(() => new THREE.Vector3(), []);
  const lookTarget = useMemo(() => new THREE.Vector3(), []);

  const ringSegments = ringSegmentsFor(quality);
  const ringGeometry = useMemo(() => {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute(
      "position",
      new THREE.BufferAttribute(new Float32Array((ringSegments + 1) * 3), 3),
    );
    return geometry;
  }, [ringSegments]);
  useEffect(() => () => ringGeometry.dispose(), [ringGeometry]);
  const ringShape = useRef<RingShapeCache | null>(null);

  const portal = useMemo(
    () => (overlay ? { current: overlay } : undefined),
    [overlay],
  );

  useEffect(() => {
    if (!overlay || !interactive) return;
    const solve = () => {
      const previousActive = lastCollisionActiveRef.current;
      if (previousActive !== activeGroupId) {
        // A dimmed label's old lane offset is stale. Preserve the very first
        // label hover from idle (null -> group), but reset when switching from
        // another focused group or releasing focus so labels return to their
        // real radial anchors.
        if (previousActive !== undefined && previousActive !== null) {
          for (const marker of overlay.querySelectorAll<HTMLElement>(
            '[data-marker-anchor^="group:"]',
          )) {
            marker.style.setProperty("--marker-collision-y", "0px");
          }
        }
        lastCollisionActiveRef.current = activeGroupId;
      }
      const overlayRect = overlay.getBoundingClientRect();
      const elements = [
        ...overlay.querySelectorAll<HTMLElement>("[data-marker-anchor]"),
      ].filter(
        (element) =>
          !element.hidden &&
          element.dataset.markerDimmed !== "true" &&
          element.getClientRects().length > 0,
      );
      const boxes: MarkerLaneBox[] = elements.map((element) => {
        const rect = element.getBoundingClientRect();
        const current =
          Number.parseFloat(
            element.style.getPropertyValue("--marker-collision-y"),
          ) || 0;
        return {
          key: element.dataset.markerAnchor ?? "",
          top: rect.top - overlayRect.top - current,
          left: rect.left - overlayRect.left,
          width: rect.width,
          height: rect.height,
        };
      });
      const laneHeight = Math.max(1, overlay.clientHeight || size.height);
      const locked: Record<string, number> = {};
      if (activeGroupId) {
        const key = groupFocusKey(activeGroupId);
        const active = elements.find(
          (element) => element.dataset.markerAnchor === key,
        );
        if (active) {
          locked[key] =
            Number.parseFloat(
              active.style.getPropertyValue("--marker-collision-y"),
            ) || 0;
        }
      }
      const offsets = markerCollisionLanes(boxes, laneHeight, 4, {
        locked,
      });
      for (const element of elements) {
        const key = element.dataset.markerAnchor ?? "";
        const value = `${(offsets.get(key) ?? 0).toFixed(2)}px`;
        if (element.style.getPropertyValue("--marker-collision-y") !== value) {
          element.style.setProperty("--marker-collision-y", value);
        }
      }
    };
    solve();
    const interval = window.setInterval(solve, activeGroupId ? 120 : 300);
    const observer =
      typeof ResizeObserver === "undefined" ? null : new ResizeObserver(solve);
    observer?.observe(overlay);
    return () => {
      window.clearInterval(interval);
      observer?.disconnect();
    };
  }, [
    activeGroupId,
    groups,
    interactive,
    overlay,
    previewSlug,
    size.height,
    size.width,
  ]);

  useFrame((frame, rawDt) => {
    const dt = Math.min(rawDt, 0.1);
    const current = rig.current;
    const hasFocus = activeIndex >= 0;
    const target = hasFocus ? 1 : 0;
    current.focus = dampValue(current.focus, target, FOCUS_DAMPING, dt);
    current.flex = dampValue(current.flex, target, FOCUS_DAMPING, dt);
    // Ease the orbit to a stop while a planet or moon is focused, then ease
    // it back up on release. An instant stop read as a jolt; a damped rate
    // keeps the ring breathing without moving the revealed moons.
    const spinTarget = !motionPaused && !hasFocus ? IDLE_SPIN_RATE : 0;
    current.spinRate = dampValue(
      current.spinRate,
      spinTarget,
      SPIN_DAMPING,
      dt,
    );
    // Freeze the angle on focus so a hovered planet stays under the pointer;
    // the rate itself still eases for a smooth restart on release.
    if (!hasFocus) current.spin += dt * current.spinRate;
    if (!motionPaused && !hasFocus) current.orbitTime += dt;

    const activeSlot = hasFocus ? slots[activeIndex] : undefined;
    const activeBaseAngle = activeSlot?.angle ?? 0;
    current.flex = settleRingFlex(current.flex);
    current.parallaxX = dampValue(
      current.parallaxX,
      frame.pointer.x * PARALLAX_X,
      PARALLAX_DAMPING,
      dt,
    );
    current.parallaxY = dampValue(
      current.parallaxY,
      frame.pointer.y * PARALLAX_Y,
      PARALLAX_DAMPING,
      dt,
    );

    // Keep the orbit centred: any pan or dolly pushes far-side markers past
    // FitScale's envelope. The active body's scale and ring flex carry the zoom.
    cameraTarget.set(
      current.parallaxX,
      CAPABILITY_CAMERA_POSITION[1] +
        current.focus * 0.8 * CAMERA_ZOOM +
        current.parallaxY,
      CAPABILITY_CAMERA_POSITION[2] - current.focus * 2.4 * CAMERA_ZOOM,
    );
    frame.camera.position.x = dampValue(
      frame.camera.position.x,
      cameraTarget.x,
      CAMERA_DAMPING,
      dt,
    );
    frame.camera.position.y = dampValue(
      frame.camera.position.y,
      cameraTarget.y,
      CAMERA_DAMPING,
      dt,
    );
    frame.camera.position.z = dampValue(
      frame.camera.position.z,
      cameraTarget.z,
      CAMERA_DAMPING,
      dt,
    );
    // Hold the orbit at frame centre: a moving camera would push markers off
    // the stage and make neighbouring groups harder to reach.
    lookTarget.set(0, 0, 0);
    frame.camera.lookAt(lookTarget);

    groups.forEach((group, index) => {
      const object = groupRefs.current[index];
      const slot = slots[index];
      if (!object || !slot) return;
      // Keep every planet on its resting slot. The ring bulges visually under
      // focus, while marker anchors stay fixed so hover targets cannot slide
      // away from the pointer.
      const angle = slot.angle + current.spin;
      const k = ringScale(slot.ring);
      object.position.set(
        rx * k * Math.cos(angle),
        0,
        rz * k * Math.sin(angle),
      );
      const scale =
        1 +
        current.focus *
          (index === activeIndex
            ? ACTIVE_GROUP_SCALE - 1
            : INACTIVE_GROUP_SCALE - 1);
      object.scale.setScalar(scale);
      const label = labelRefs.current[index];
      if (label) {
        label.rotation.y = -angle;
        // Labels keep one screen size and one radial anchor in every state.
        label.scale.setScalar(1 / scale);
      }
    });

    const ring = ringRef.current;
    if (ring) {
      ring.rotation.y = current.spin;
      const nextShape: RingShapeState = {
        flex: current.flex,
        activeAngle: current.flex === 0 ? 0 : activeBaseAngle,
        radiusX: rx,
        radiusZ: rz,
      };
      if (
        shouldRewriteRingGeometry(ringShape.current, ring.geometry, nextShape)
      ) {
        const positions = ring.geometry.attributes.position;
        for (let i = 0; i <= ringSegments; i += 1) {
          const theta = (i / ringSegments) * Math.PI * 2;
          const bulge = ringBulge(current.flex, theta, nextShape.activeAngle);
          positions.setXYZ(
            i,
            rx * bulge * Math.cos(theta),
            0,
            rz * bulge * Math.sin(theta),
          );
        }
        positions.needsUpdate = true;
        ringShape.current = { geometry: ring.geometry, shape: nextShape };
      }
    }

    if (activeGroup && activeGeometry) {
      const count = activeGroup.moons.length;
      const orbitRadius =
        activeGeometry.ringExtent +
        MOON_ORBIT_CLEARANCE * activeGeometry.bodyScale;
      activeGroup.moons.forEach((moon, index) => {
        const object = moonRefs.current[index];
        if (!object) return;
        const [x, y, z] = moonOffset(
          index,
          count,
          current.orbitTime,
          orbitRadius + (index % 3) * (MOON_ORBIT_VARIATION / 2),
        );
        object.position.set(x, y, z);
        object.rotation.y = current.orbitTime * 0.2;
      });
    }
  });

  return (
    <FitScale rx={fitRadii.rx} radiusY={fitRadii.ry} paddingX={FIT_PADDING_X}>
      <Star>
        <lineLoop ref={ringRef} geometry={ringGeometry} frustumCulled={false}>
          <lineBasicMaterial
            color="#FFFFFF"
            transparent
            opacity={0.2}
            depthWrite={false}
          />
        </lineLoop>
        {groups.map((group, index) => {
          const visual = group.visual;
          const geometry = capabilityGroupGeometry(visual, size.width);
          const renderVisual = {
            ...visual,
            rings: geometry.rings,
            moons: [],
            rotationSpeed: motionPaused ? 0 : visual.rotationSpeed,
          };
          const isActive = group.id === activeGroupId;
          return (
            <group
              key={group.id}
              ref={(object) => {
                groupRefs.current[index] = object;
              }}
              userData={{ capabilityPlanet: group.id }}
            >
              <group
                onPointerOver={
                  interactive
                    ? (event: ThreeEvent<PointerEvent>) => {
                        event.stopPropagation();
                        handlers.onGroupPointerEnter(
                          group.id,
                          pointerSample(event),
                        );
                      }
                    : undefined
                }
                onClick={
                  interactive
                    ? (event: ThreeEvent<MouseEvent>) => {
                        if (isMarkerTarget(event.nativeEvent.target)) return;
                        event.stopPropagation();
                        handlers.onGroupActivate(group.id, "pointer");
                      }
                    : undefined
                }
              >
                <Planet
                  slot={ORIGIN_SLOT}
                  visual={renderVisual}
                  radius={geometry.radius}
                  sphere={sphere}
                  quality={quality}
                />
              </group>
              <Html
                position={[0, 0, 0]}
                center
                portal={portal}
                zIndexRange={BODY_ANCHOR_Z_INDEX_RANGE}
              >
                <span
                  className={styles.bodyAnchor}
                  data-planet-anchor={group.id}
                  aria-hidden="true"
                />
              </Html>
              <group
                ref={(object) => {
                  labelRefs.current[index] = object;
                }}
              >
                <Html
                  position={[geometry.markerY, 0, 0]}
                  center
                  portal={portal}
                  zIndexRange={Z_INDEX_RANGE}
                >
                  <CapabilityGroupMarker
                    group={group}
                    interactive={interactive}
                    expanded={isActive}
                    roving={rovingGroupId === group.id}
                    dimmed={activeGroupId !== null && !isActive}
                    below={slots[index]?.labelAbove === false}
                    moonListId={moonListId(group.id)}
                    registerMarker={(element) => {
                      if (element) {
                        groupMarkerElements.current.set(group.id, element);
                      } else {
                        groupMarkerElements.current.delete(group.id);
                      }
                    }}
                    handlers={handlers}
                  />
                </Html>
              </group>
              {isActive
                ? group.moons.map((moon, moonIndex) => (
                    <RepositoryMoon
                      key={moon.slug}
                      moon={moon}
                      groupId={group.id}
                      sphere={sphere}
                      interactive={interactive}
                      expanded={previewSlug === moon.slug}
                      previewPinned={previewPinned}
                      handlers={handlers}
                      portal={portal}
                      register={(object) => {
                        moonRefs.current[moonIndex] = object;
                      }}
                    />
                  ))
                : null}
            </group>
          );
        })}
      </Star>
    </FitScale>
  );
}

function RepositoryMoon({
  moon,
  groupId,
  sphere,
  interactive,
  expanded,
  previewPinned,
  handlers,
  portal,
  register,
}: {
  moon: CapabilityOrbitRepository;
  groupId: CapabilityId;
  sphere: THREE.BufferGeometry;
  interactive: boolean;
  expanded: boolean;
  previewPinned: boolean;
  handlers: CapabilityMarkerHandlers;
  portal: { current: HTMLElement } | undefined;
  register: (object: THREE.Group | null) => void;
}) {
  const material = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: moon.visual.color,
        roughness: 0.9,
        metalness: 0,
      }),
    [moon.visual.color],
  );
  useEffect(() => () => material.dispose(), [material]);
  const radius = moonRadius(moon.visual);

  return (
    <group
      ref={register}
      userData={{
        repositoryMoon: moon.slug,
        pinnedPreview: previewPinned && expanded,
      }}
    >
      <mesh
        geometry={sphere}
        material={material}
        scale={radius}
        frustumCulled={false}
        onPointerOver={
          interactive
            ? (event: ThreeEvent<PointerEvent>) => {
                event.stopPropagation();
                handlers.onMoonPointerEnter(
                  groupId,
                  moon.slug,
                  pointerSample(event),
                );
              }
            : undefined
        }
        onPointerOut={
          interactive ? () => handlers.onMoonPointerLeave(false) : undefined
        }
        onClick={
          interactive
            ? (event: ThreeEvent<MouseEvent>) => {
                if (isMarkerTarget(event.nativeEvent.target)) return;
                event.stopPropagation();
                handlers.onMoonActivate(groupId, moon.slug, "pointer");
              }
            : undefined
        }
      />
      <Html
        position={[0, 0, 0]}
        center
        portal={portal}
        zIndexRange={BODY_ANCHOR_Z_INDEX_RANGE}
      >
        <span
          className={styles.bodyAnchor}
          data-moon-anchor={moon.slug}
          aria-hidden="true"
        />
      </Html>
      <Html
        position={[0, radius + 0.8, 0]}
        center
        portal={portal}
        zIndexRange={Z_INDEX_RANGE}
      >
        <CapabilityMoonMarker
          groupId={groupId}
          moon={moon}
          interactive={interactive}
          expanded={expanded}
          previewId="capability-repository-preview"
          handlers={handlers}
        />
      </Html>
    </group>
  );
}

/** Exposed for tests: the ring's damped bulge is shared with the camera. */
export function ringBulge(
  flex: number,
  theta: number,
  activeAngle: number,
): number {
  return 1 + 0.09 * flex * Math.cos(theta - activeAngle);
}

/** Exposed for tests: active moons are repository records, not legacy labels. */
export function repositoryMoonSlugs(
  group: CapabilityOrbitGroup | undefined,
): string[] {
  return group ? group.moons.map((moon) => moon.slug) : [];
}

/** Exposed for tests: the scene composes DTO order, never legacy moons. */
