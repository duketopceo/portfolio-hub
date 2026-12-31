import { z } from "zod";
import { PLANET_SURFACES } from "@/lib/planet-spec";

/**
 * Visual primitives shared by capability planets and repository moons.
 * Pure schema only (no server-only, no catalog imports) so both the server
 * builder and the client scene can use the same contract.
 */

const hex = z.string().regex(/^#[0-9a-fA-F]{6}$/, "expected a #RRGGBB colour");

/** Visual primitives only: no legacy moon labels, hrefs, or URLs. */
export const sceneBodyVisualSchema = z.strictObject({
  surface: z.enum(PLANET_SURFACES),
  palette: z.tuple([hex, hex, hex]),
  seed: z.number().int(),
  tilt: z.number(),
  rotationSpeed: z.number(),
  atmosphere: z.strictObject({
    strength: z.number(),
    color: hex,
  }),
  size: z.enum(["xs", "sm", "md", "lg", "xl"]),
  shape: z.enum(["sphere", "hex", "diamond", "cube"]),
  color: hex,
  rings: z.array(
    z.strictObject({
      color: hex,
      opacity: z.number(),
      tilt: z.number(),
      inner: z.number(),
      outer: z.number(),
      bands: z.number().int(),
    })
  ),
});

export type SceneBodyVisual = z.infer<typeof sceneBodyVisualSchema>;
