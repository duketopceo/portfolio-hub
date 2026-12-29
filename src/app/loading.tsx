"use client";

import { useSyncExternalStore } from "react";
import dynamic from "next/dynamic";
import DecorativeEffectBoundary from "@/components/DecorativeEffectBoundary";
import { useMediaQuery } from "@/lib/use-media-query";
import { PageShell } from "@/components/design";

const UplinkLoader = dynamic(
  () =>
    import("@designcodeio/threeui/components/UplinkLoader").then(
      ({ UplinkLoader }) => UplinkLoader
    ),
  { ssr: false, loading: () => null }
);

export default function Loading() {
  // The visible label is client-only so it never appears in the SSR HTML.
  const mounted = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );
  const enabled = !useMediaQuery("(prefers-reduced-motion: reduce)", true);

  return (
    <PageShell className="min-h-[50vh] flex flex-col items-center justify-center gap-4">
      <div className="uplink-loader-wrap" role="status" aria-label="Loading">
        <DecorativeEffectBoundary>
          {enabled ? <UplinkLoader /> : null}
        </DecorativeEffectBoundary>
        <span className="sr-only">Loading…</span>
      </div>
      {mounted && <p className="uplink-loader-label">Loading</p>}
    </PageShell>
  );
}
