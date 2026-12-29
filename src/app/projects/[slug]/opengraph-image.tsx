import { ImageResponse } from "next/og";
import { getProjectBySlug, getAllSlugs } from "@/lib/github";
import { categoryMeta } from "@/data/projects";
import { capabilityLabel } from "@/data/capability-meta";
import { TYPE_SCALE_PX } from "@/lib/type-scale";

export const alt = "Project dossier";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const revalidate = 3600;
export const dynamicParams = false;

export function generateStaticParams() {
  return getAllSlugs().map((slug) => ({ slug }));
}

/** Per-dossier share card. Only curated catalog copy is used, so private
 *  entries never expose repo names or URLs. */
export default async function Image({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const project = await getProjectBySlug(slug);
  const title = project?.displayName ?? "Project";
  const tagline = project?.tagline ?? "";
  const capability = project
    ? capabilityLabel(project, categoryMeta[project.category]?.label)
    : "";

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: 72,
          background: "#000000",
          color: "#F2EFEA",
          borderLeft: "12px solid #FFFFFF",
        }}
      >
        <div
          style={{
            display: "flex",
            fontSize: TYPE_SCALE_PX.sm,
            letterSpacing: 4,
            textTransform: "uppercase",
            color: "#B8B8B8",
          }}
        >
          {capability || "Project dossier"}
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
          <div
            style={{
              display: "flex",
              fontSize: TYPE_SCALE_PX["3xl"],
              fontWeight: 700,
              lineHeight: 1.15,
            }}
          >
            {title}
          </div>
          {tagline && (
            <div
              style={{
                display: "flex",
                fontSize: TYPE_SCALE_PX.lg,
                lineHeight: 1.45,
                color: "#B8B8B8",
                maxWidth: 980,
              }}
            >
              {tagline.length > 140 ? `${tagline.slice(0, 137)}...` : tagline}
            </div>
          )}
        </div>
        <div
          style={{
            display: "flex",
            fontSize: TYPE_SCALE_PX.base,
            color: "#FFFFFF",
          }}
        >
          Luke Kimball · Applied AI engineer
        </div>
      </div>
    ),
    size,
  );
}
