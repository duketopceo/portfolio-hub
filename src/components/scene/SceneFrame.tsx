"use client";

import {
  Children,
  Component,
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  Canvas,
  events as createPointerEvents,
  useFrame,
  useThree,
  type CameraProps,
  type EventManager,
  type RootState,
  type RootStore,
} from "@react-three/fiber";
import type { OrbitSceneStatus } from "@/components/capability-orbit/orbit-interaction";
import type { Scene } from "three";
import { useMediaQuery } from "@/lib/use-media-query";
import { framePolicy } from "@/lib/render-capability";
import { probeWebGL, type WebGLTier } from "@/lib/webgl-probe";

/** Frame-rate cap while a software rasteriser is drawing the scene. */
const SOFTWARE_FPS = 10;

/** Renderer lifecycle reported to the host. The host owns fallback/UI. */
export type SceneFrameStatus = OrbitSceneStatus;

export interface SceneFrameLifecycle {
  status: SceneFrameStatus;
  reducedMotion: boolean;
  /** On screen and the document is visible. */
  inView: boolean;
  /** Frame production is paused (offscreen, hidden tab, context lost, or reduced motion). */
  paused: boolean;
  contextLost: boolean;
  hasContent: boolean;
  webgl: WebGLTier;
  error: Error | null;
}

interface SceneFrameProps {
  children: ReactNode;
  className?: string;
  camera?: CameraProps;
  dpr?: [number, number];
  /**
   * Keep the drawing buffer between frames (pixel readback, screenshots of the
   * canvas). Costs memory bandwidth every frame; the always-on background
   * turns it off.
   */
  preserveDrawingBuffer?: boolean;
  /** GPU selection hint; lite/mobile scenes stay on the integrated GPU. */
  powerPreference?: "default" | "high-performance" | "low-power";
  /**
   * Element that receives R3F pointer events. Coordinates are derived from
   * client position against this element's rect, so events bubbling from
   * overlaid DOM markers still raycast the body underneath the pointer.
   */
  eventSource?: HTMLElement | null;
  /**
   * Host-provided WebGL tier when the host already probed (and decided whether
   * to mount a canvas at all). When omitted, the cached probe is used.
   */
  webgl?: WebGLTier;
  /**
   * Called with `true` once after the first rendered frame with content, and
   * with `false` if that live scene is later lost. Never latches: a restored
   * context/content can report `true` again.
   */
  onReadyChange?: (ready: boolean) => void;
  /** Coarse lifecycle status; no fallback UI is rendered here. */
  onStatusChange?: (status: SceneFrameStatus) => void;
  /** Rich lifecycle/pause reporting for the host's frame policy. */
  onLifecycleChange?: (lifecycle: SceneFrameLifecycle) => void;
  /** A click on the event source that hits no interactive 3D object. */
  onPointerMissed?: (event: MouseEvent) => void;
  /**
   * Change this value to retry after a renderer error without losing host
   * state. Context restoration also retries automatically.
   */
  resetKey?: string | number;
}

/**
 * Software GL only: the Canvas runs frameloop "demand" and this drives a
 * throttled invalidate loop, so animation stays time-based but the CPU
 * rasteriser draws ~SOFTWARE_FPS frames per second instead of every rAF.
 */
function SoftwareThrottle() {
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => {
    const id = window.setInterval(() => invalidate(), 1000 / SOFTWARE_FPS);
    return () => window.clearInterval(id);
  }, [invalidate]);
  return null;
}

/**
 * Sibling overlay that drei <Html> markers portal into — outside the
 * aria-hidden canvas element and outside the R3F container's pointer-inert
 * subtree semantics. Null until mounted.
 */
const SceneOverlayContext = createContext<HTMLElement | null>(null);

export function useSceneOverlay() {
  return useContext(SceneOverlayContext);
}

/**
 * Error containment only. A failed renderer is reported upward; it is never
 * replaced with a second fallback tree inside SceneFrame.
 */
class SceneBoundary extends Component<
  {
    children: ReactNode;
    resetKey: string | number;
    onError: (error: Error) => void;
  },
  { failed: boolean }
> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: Error) {
    this.props.onError(error);
  }

  componentDidUpdate(previous: {
    children: ReactNode;
    resetKey: string | number;
    onError: (error: Error) => void;
  }) {
    if (this.state.failed && previous.resetKey !== this.props.resetKey) {
      this.setState({ failed: false });
    }
  }

  render() {
    return this.state.failed ? null : this.props.children;
  }
}

/**
 * R3F's default event compute reads offsetX/offsetY, which are relative to the
 * native event target. Marker buttons sit over the stage, so those offsets
 * would raycast the wrong point. Measure against the connected event source
 * instead; client coordinates stay correct no matter which child was hit.
 */
function createScenePointerEvents(store: RootStore): EventManager<HTMLElement> {
  const manager = createPointerEvents(store);
  return {
    ...manager,
    compute(event, state, previous) {
      const source = state.events.connected;
      const rect = source?.getBoundingClientRect();
      if (!rect || rect.width === 0 || rect.height === 0) {
        manager.compute?.(event, state, previous);
        return;
      }
      state.pointer.set(
        ((event.clientX - rect.left) / rect.width) * 2 - 1,
        -((event.clientY - rect.top) / rect.height) * 2 + 1,
      );
      state.raycaster.setFromCamera(state.pointer, state.camera);
    },
  };
}

/** True when the scene contains something the renderer can actually draw. */
function hasRenderableContent(scene: Scene): boolean {
  let found = false;
  scene.traverse((object) => {
    if (
      ("isMesh" in object && object.isMesh === true) ||
      ("isPoints" in object && object.isPoints === true) ||
      ("isLine" in object && object.isLine === true) ||
      ("isSprite" in object && object.isSprite === true)
    ) {
      found = true;
    }
  });
  return found;
}

/**
 * Fires once on the first frame after renderable content mounts. It is only
 * mounted when the scene has content and is not failed, so an empty or failed
 * scene never reports readiness.
 */
function FirstFrameSignal({
  active,
  onFirstFrame,
}: {
  active: boolean;
  onFirstFrame: () => void;
}) {
  const fired = useRef(false);
  useFrame((state) => {
    if (!active || fired.current) return;
    // An empty group is still an empty scene: never claim readiness for it.
    if (!hasRenderableContent(state.scene)) return;
    fired.current = true;
    onFirstFrame();
  });
  return null;
}

function hasSceneContent(children: ReactNode): boolean {
  return Children.toArray(children).length > 0;
}

/**
 * Shared mount contract for every R3F surface:
 * - prefers-reduced-motion or no WebGL → no canvas; report `fallback` and let
 *   the host keep its own server-rendered fallback visible
 * - IntersectionObserver + document visibility → frame loop pauses when
 *   scrolled out or hidden; lifecycle reports the pause
 * - aria-hidden scoped to the <canvas> element only — drei <Html> markers
 *   portal into the (visible) R3F container and must stay in the a11y tree
 * - pointer-events: none on the R3F container; markers re-enable themselves.
 *   eventSource defaults to the host so camera parallax observes the stage
 *   without the canvas taking hit-testing away from DOM links. Hosts with
 *   interactive meshes can point it at a dedicated hit surface instead.
 * - context loss reports `context-lost`, keeps the host's logical state, and
 *   remounts the renderer when the browser restores the context
 * - render/context-creation errors report `error`; there is no local fallback
 *   tree and no host fallback is duplicated here
 * - the host owns first-frame timeout and fallback decisions
 */
export default function SceneFrame({
  children,
  className,
  camera,
  dpr = [1, 1.5],
  preserveDrawingBuffer = true,
  powerPreference = "low-power",
  eventSource,
  webgl: webglProp,
  onReadyChange,
  onStatusChange,
  onLifecycleChange,
  onPointerMissed,
  resetKey = 0,
}: SceneFrameProps) {
  const [hostEl, setHostEl] = useState<HTMLDivElement | null>(null);
  const [overlayEl, setOverlayEl] = useState<HTMLDivElement | null>(null);
  const reducedMotion = useMediaQuery("(prefers-reduced-motion: reduce)", true);
  const motionOK = !reducedMotion;
  // Optimistic: run the frame loop immediately. IO only ever downgrades to
  // paused when the surface scrolls out — hidden tabs throttle rAF anyway.
  const [inView, setInView] = useState(true);
  const [tabVisible, setTabVisible] = useState(true);
  const [ctxLost, setCtxLost] = useState(false);
  const [firstFrameState, setFirstFrameState] = useState<{
    generation: string;
    ready: boolean;
  }>({ generation: "", ready: false });
  const [contextEpoch, setContextEpoch] = useState(0);
  const [failure, setFailure] = useState<{
    generation: string;
    error: Error;
  } | null>(null);
  const [detectedWebgl] = useState<WebGLTier>(() =>
    typeof window === "undefined" ? "none" : probeWebGL(),
  );
  // Host-supplied tier wins; otherwise use the one-time cached probe.
  const webgl = webglProp ?? detectedWebgl;
  const hasContent = hasSceneContent(children);
  // Any new canvas generation must prove its own first frame. Deriving the
  // generation avoids reset effects and makes empty/failed scenes unable to
  // inherit a previous scene's readiness.
  const generation = `${resetKey}:${contextEpoch}:${motionOK}:${webgl}:${hasContent}`;
  const firstFrame =
    firstFrameState.generation === generation && firstFrameState.ready;
  const renderError = failure?.generation === generation ? failure.error : null;

  // Hidden tab: stop the loop outright rather than lean on rAF throttling.
  useEffect(() => {
    const sync = () => setTabVisible(document.visibilityState !== "hidden");
    sync();
    document.addEventListener("visibilitychange", sync);
    return () => document.removeEventListener("visibilitychange", sync);
  }, []);

  useEffect(() => {
    if (!hostEl || !motionOK || typeof IntersectionObserver === "undefined") {
      return;
    }
    const io = new IntersectionObserver(
      ([entry]) => setInView(entry.isIntersecting),
      { rootMargin: "10%" },
    );
    io.observe(hostEl);
    return () => io.disconnect();
  }, [hostEl, motionOK]);

  useEffect(() => {
    if (!hostEl) return;
    const onContextLost = (event: Event) => {
      event.preventDefault();
      setCtxLost(true);
      setFirstFrameState((current) => ({ ...current, ready: false }));
    };
    const onContextRestored = () => {
      setCtxLost(false);
      setFailure(null);
      setContextEpoch((epoch) => epoch + 1);
    };
    const onContextCreationError = (event: Event) => {
      event.preventDefault();
      const detail =
        "statusMessage" in event && typeof event.statusMessage === "string"
          ? event.statusMessage
          : "WebGL context creation failed";
      setFailure({ generation, error: new Error(detail) });
      setFirstFrameState((current) => ({ ...current, ready: false }));
    };
    hostEl.addEventListener("webglcontextlost", onContextLost, true);
    hostEl.addEventListener("webglcontextrestored", onContextRestored, true);
    hostEl.addEventListener(
      "webglcontextcreationerror",
      onContextCreationError,
      true,
    );
    return () => {
      hostEl.removeEventListener("webglcontextlost", onContextLost, true);
      hostEl.removeEventListener(
        "webglcontextrestored",
        onContextRestored,
        true,
      );
      hostEl.removeEventListener(
        "webglcontextcreationerror",
        onContextCreationError,
        true,
      );
    };
  }, [hostEl, generation]);

  const onCreated = useCallback((state: RootState) => {
    // Only the canvas is decorative-hidden — DOM markers portal to the
    // sibling overlay and must stay in the accessibility tree.
    state.gl.domElement.setAttribute("aria-hidden", "true");
  }, []);

  const onFirstFrame = useCallback(
    () => setFirstFrameState({ generation, ready: true }),
    [generation],
  );
  const onSceneError = useCallback(
    (error: Error) => {
      setFailure({ generation, error });
      setFirstFrameState((current) => ({ ...current, ready: false }));
    },
    [generation],
  );

  const failed = renderError !== null;
  const noCanvas = reducedMotion || webgl === "none" || !hasContent;
  const canMountCanvas = motionOK && webgl !== "none" && hasContent && !failed;
  const software = webgl === "software";
  const visible = inView && tabVisible;
  const policy = framePolicy({
    inView: visible && !ctxLost,
    software,
    dpr,
  });

  const status: SceneFrameStatus = failed
    ? "error"
    : noCanvas
      ? hasContent
        ? "fallback"
        : "idle"
      : ctxLost
        ? "context-lost"
        : firstFrame
          ? "ready"
          : "loading";

  // Lifecycle reporting is side-effect free for the host: it can update its
  // own fallback/focus/clock without SceneFrame rendering any of that tree.
  const lifecycle = useMemo<SceneFrameLifecycle>(
    () => ({
      status,
      reducedMotion,
      inView: visible,
      paused: !visible || ctxLost || reducedMotion,
      contextLost: ctxLost,
      hasContent,
      webgl,
      error: renderError,
    }),
    [status, reducedMotion, visible, ctxLost, hasContent, webgl, renderError],
  );

  useEffect(() => {
    onLifecycleChange?.(lifecycle);
  }, [lifecycle, onLifecycleChange]);

  const lastStatus = useRef<SceneFrameStatus | null>(null);
  useEffect(() => {
    if (lastStatus.current === status) return;
    lastStatus.current = status;
    onStatusChange?.(status);
  }, [status, onStatusChange]);

  // Preserve the old onReadyChange contract: true only after a real first
  // frame; false when an established live scene is lost. Initial loading and
  // empty states don't spam false, but a no-canvas fallback does report.
  const lastReady = useRef<boolean | null>(null);
  useEffect(() => {
    const ready = status === "ready";
    const shouldReport =
      ready ||
      status === "fallback" ||
      status === "error" ||
      status === "context-lost";
    if (!shouldReport || lastReady.current === ready) return;
    lastReady.current = ready;
    onReadyChange?.(ready);
  }, [status, onReadyChange]);

  return (
    <div ref={setHostEl} className={className}>
      {canMountCanvas ? (
        <SceneOverlayContext.Provider value={overlayEl}>
          <SceneBoundary
            resetKey={`${resetKey}:${contextEpoch}`}
            onError={onSceneError}
          >
            <Canvas
              key={contextEpoch}
              frameloop={policy.frameloop}
              dpr={policy.dpr}
              camera={camera}
              gl={{
                antialias: policy.antialias,
                alpha: true,
                powerPreference,
                preserveDrawingBuffer,
              }}
              style={{ pointerEvents: "none" }}
              events={createScenePointerEvents}
              eventSource={eventSource ?? hostEl ?? undefined}
              onPointerMissed={onPointerMissed}
              onCreated={onCreated}
            >
              {overlayEl ? (
                <>
                  {children}
                  {policy.throttle && <SoftwareThrottle />}
                  <FirstFrameSignal
                    active={!ctxLost}
                    onFirstFrame={onFirstFrame}
                  />
                </>
              ) : null}
            </Canvas>
          </SceneBoundary>
          <div ref={setOverlayEl} className="scene-overlay" />
        </SceneOverlayContext.Provider>
      ) : null}
    </div>
  );
}
