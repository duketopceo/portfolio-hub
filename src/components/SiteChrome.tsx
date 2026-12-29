"use client";

import { usePathname } from "next/navigation";
import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { useCosmosMode } from "@/components/cosmos/use-cosmos-mode";
import DecorativeEffectBoundary from "@/components/DecorativeEffectBoundary";
import type { CosmosTier } from "@/lib/cosmos-quality";

// Decorative WebGL is loaded only after the first real interaction. The
// server-rendered star plate remains the complete first-paint experience.
const CosmosLive = lazy(() => import("@/components/cosmos/CosmosLive"));

const ENGAGEMENT_EVENTS = [
  "pointermove",
  "pointerdown",
  "keydown",
  "touchstart",
  "wheel",
] as const;

/** Footer is passed as a server-rendered child so the catalog stays out of the client bundle. */
export function SiteFooter({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  if (pathname?.startsWith("/podcast")) return null;
  return <>{children}</>;
}

/**
 * Site background: deep space and stars, nothing else. The server-rendered SVG
 * plate is the first paint and the fallback for reduced motion, Save-Data,
 * missing WebGL, low/unknown memory, software GL without the explicit QA
 * override, and renderer failure.
 *
 * `useCosmosMode` reads the same deterministic capability tier as the
 * navigator (`pickCosmosMode`): the starfield is live only when the navigator
 * is full. Lite and static navigator tiers keep this plate with no background
 * canvas; there is no independent starfield upgrade path. The live scene is
 * also home-only, so reading routes never create a background GPU context.
 *
 * On the capable home tier the live scene mounts after the visitor first
 * interacts on `/`; interaction on reading routes does not arm it. The plate
 * steps aside only after a real frame. Context loss restores the plate;
 * sustained slow frames step quality down and then give up for the visit
 * (`data-cosmos-tier` records the rung).
 */
export function SiteBackground({ plate }: { plate: ReactNode }) {
  const pathname = usePathname();
  const mode = useCosmosMode();
  const [sceneReady, setSceneReady] = useState(false);
  const [gaveUp, setGaveUp] = useState(false);
  const [engaged, setEngaged] = useState(false);
  const [tier, setTier] = useState<CosmosTier>("full");
  // CosmosLive reports the tier before giving up, so the attribute ends on "plate".
  const onGiveUp = useCallback(() => setGaveUp(true), []);

  useEffect(() => {
    if (engaged || pathname !== "/") return;
    const engage = () => setEngaged(true);
    const options: AddEventListenerOptions = { once: true, passive: true };
    for (const event of ENGAGEMENT_EVENTS) {
      window.addEventListener(event, engage, options);
    }
    return () => {
      for (const event of ENGAGEMENT_EVENTS) {
        window.removeEventListener(event, engage);
      }
    };
  }, [engaged, pathname]);

  const live = mode === "live" && engaged && !gaveUp && pathname === "/";
  if (pathname?.startsWith("/podcast")) return null;
  return (
    <div
      className="cosmic-bg"
      aria-hidden="true"
      data-cosmos={live ? "live" : "static"}
      data-scene={live && sceneReady ? "live" : "plate"}
      data-cosmos-tier={mode === "live" && pathname === "/" ? tier : undefined}
    >
      {plate}
      {live ? (
        <DecorativeEffectBoundary onError={onGiveUp}>
          <Suspense fallback={null}>
            <CosmosLive
              onReadyChange={setSceneReady}
              onTierChange={setTier}
              onGiveUp={onGiveUp}
            />
          </Suspense>
        </DecorativeEffectBoundary>
      ) : null}
      <div className="cosmic-bg__noise" />
      <div className="cosmic-bg__scrim" />
      <div className="cosmic-bg__vignette" />
    </div>
  );
}
