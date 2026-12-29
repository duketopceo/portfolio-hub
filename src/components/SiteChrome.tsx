"use client";

import dynamic from "next/dynamic";
import { usePathname } from "next/navigation";
import { useCallback, useState, type ReactNode } from "react";
import { useCosmosMode } from "@/components/cosmos/use-cosmos-mode";
import type { CosmosTier } from "@/lib/cosmos-quality";

const CosmosLive = dynamic(() => import("@/components/cosmos/CosmosLive"), {
  ssr: false,
});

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
 * On the capable home tier the live scene mounts after first paint and the
 * plate steps aside only after a real frame. Context loss restores the plate;
 * sustained slow frames step quality down and then give up for the visit
 * (`data-cosmos-tier` records the rung).
 */
export function SiteBackground({ plate }: { plate: ReactNode }) {
  const pathname = usePathname();
  const mode = useCosmosMode();
  const [sceneReady, setSceneReady] = useState(false);
  const [gaveUp, setGaveUp] = useState(false);
  const [tier, setTier] = useState<CosmosTier>("full");
  // CosmosLive reports the tier before giving up, so the attribute ends on "plate".
  const onGiveUp = useCallback(() => setGaveUp(true), []);
  const live = mode === "live" && !gaveUp && pathname === "/";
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
        <CosmosLive onReadyChange={setSceneReady} onTierChange={setTier} onGiveUp={onGiveUp} />
      ) : null}
      <div className="cosmic-bg__noise" />
      <div className="cosmic-bg__scrim" />
      <div className="cosmic-bg__vignette" />
    </div>
  );
}
