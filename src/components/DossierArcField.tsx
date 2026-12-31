"use client";

import dynamic from "next/dynamic";
import DecorativeEffectBoundary from "@/components/DecorativeEffectBoundary";
import { useMediaQuery } from "@/lib/use-media-query";

const PredictiveArcCanvas = dynamic(
  () =>
    import("@designcodeio/threeui/components/PredictiveArcCanvas").then(
      ({ PredictiveArcCanvas }) => PredictiveArcCanvas
    ),
  { ssr: false, loading: () => null }
);

/**
 * Trajectory arcs behind the dossier hero — survey-chart telemetry lines.
 * Disabled under reduced motion and on touch-sized/non-fine-pointer screens;
 * the hero reads fine without it.
 */
export default function DossierArcField() {
  // PredictiveArcCanvas redraws a full pixel field every frame. On touch-sized
  // screens that can occupy the main thread continuously under CPU pressure,
  // so the hero keeps its static composition instead. One media subscription
  // covers both the viewport/pointer capability and motion preference.
  const enabled = useMediaQuery(
    "(min-width: 768px) and (pointer: fine) and (prefers-reduced-motion: no-preference)",
    false,
  );

  if (!enabled) return null;

  return (
    <DecorativeEffectBoundary>
      <div className="dossier-hero__arcs" aria-hidden="true">
        <PredictiveArcCanvas
          variant="predictive"
          mode="dark"
          speed={0.6}
          spacing={22}
          dotSize={1.6}
          archHeight={0.9}
          thickness={1.2}
          brightness={1.15}
          saturation={0}
        />
      </div>
    </DecorativeEffectBoundary>
  );
}
