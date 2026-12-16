import { listedProjects } from "@/lib/catalog";
import { rankProjects } from "@/lib/ranking";
import { DEFAULT_PIN_COUNT } from "@/lib/ranking-core";

/** The signal and the hire page feature the flagships: ranking positions 1 to DEFAULT_PIN_COUNT. */
export const FEATURED_COUNT = DEFAULT_PIN_COUNT;

/** Slugs at ranking positions 1 to `FEATURED_COUNT`, in rank order. */
export function featuredSlugs(): string[] {
  return rankProjects(listedProjects())
    .slice(0, FEATURED_COUNT)
    .map((p) => p.slug);
}
