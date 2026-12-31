import type { ReactNode } from "react";
import type { EnrichedProject } from "@/lib/types";
import { cardOf, isShowcaseEligible } from "@/lib/showcase";
import { DossierGlance } from "@/components/dossier/DossierGlance";
import ShowcaseMedia from "./ShowcaseMedia";
import SkillChips from "./SkillChips";
import RoadmapTimeline from "./RoadmapTimeline";

/**
 * Dossier at-a-glance: the loop (or its poster) floats beside the summary so the
 * words wrap around it on a wide screen, and stacks above it on a phone. Skills
 * chips and the roadmap follow when the catalog has them. Excluded entries
 * render the summary only.
 */
export default function ShowcaseExplainer({
  project,
  accentColor,
  children,
}: {
  project: EnrichedProject;
  accentColor: string;
  /** Override the summary copy; defaults to the dossier at-a-glance rows. */
  children?: ReactNode;
}) {
  const isEligible = isShowcaseEligible(project.slug);
  const body =
    children ??
    (isEligible ? (
      <DossierGlance project={project} />
    ) : (
      <p className="cosmic-readable">{project.description}</p>
    ));
  if (!isEligible) return <>{body}</>;
  const card = cardOf(project);
  return (
    <div className="showcase-explain" data-tier={card?.tier ?? "none"}>
      <div className="showcase-explain__flow">
        <figure className="showcase-explain__figure">
          <ShowcaseMedia
            slug={project.slug}
            name={project.displayName}
            capability={project.capability}
            accent={accentColor}
            card={card}
            mode="auto"
          />
          {card?.gif && <figcaption className="showcase-explain__caption">{card.gif.alt}</figcaption>}
        </figure>
        <div className="showcase-explain__text">{body}</div>
      </div>
      <SkillChips skills={card?.skills} />
      <RoadmapTimeline roadmap={card?.roadmap} />
    </div>
  );
}
