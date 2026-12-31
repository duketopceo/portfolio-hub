import { notFound } from "next/navigation";
import type { CSSProperties } from "react";
import { toClientProject } from "@/lib/client-project";
import {
  getProjectBySlug,
  getAllSlugs,
  getEnrichedProjects,
  fetchReadme,
  enrichProjectActivity,
} from "@/lib/github";
import { getOrbitAdjacent } from "@/lib/project-completeness";
import { rankProjects } from "@/lib/ranking";
import { isProjectLive } from "@/lib/deployments";
import { componentsOf } from "@/lib/catalog";
import { catColors } from "@/lib/utils";
import { categoryMeta } from "@/data/projects";
import { capabilityAccent, capabilityLabel } from "@/data/capability-meta";
import DemoEmbed from "@/components/DemoEmbed";
import {
  ProjectHero,
  DossierFooterNav,
  DossierActivityTimeline,
  DossierBody,
  ProjectMediaSection,
  ComponentsList,
  DossierEvidence,
  DossierSection,
} from "@/components/dossier";
import {
  DossierDemoSection,
  hasDossierDemo,
} from "@/components/dossier/demo/DossierDemoSection";
import { getProjectActivityTimeline } from "@/lib/github-activity";
import { MediaFrame, PageShell } from "@/components/design";
import ShowcaseExplainer from "@/components/showcase/ShowcaseExplainer";
import ThemedPoster from "@/components/showcase/ThemedPoster";
import { isShowcaseEligible } from "@/lib/showcase";

export const revalidate = 3600;
export const dynamicParams = false;

export async function generateStaticParams() {
  return getAllSlugs().map((slug) => ({ slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const project = await getProjectBySlug(slug);
  if (!project) return { title: "Project Not Found" };
  return {
    title: project.displayName,
    description: project.tagline,
  };
}

export default async function ProjectDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const sourceProjects = await getEnrichedProjects();
  const registryIndex = sourceProjects.findIndex((p) => p.slug === slug);
  const allProjects = rankProjects(sourceProjects);
  const adjacent = getOrbitAdjacent(allProjects, slug);
  if (!adjacent) notFound();

  const { project: baseProject, prev: prevProject, next: nextProject } =
    adjacent;

  // Private entries are a publication boundary: use curated catalog fields only.
  // No enrichment, activity, README, or runtime SHOWCASE.md fetch is started.
  const hasShowcase = Boolean(baseProject.private && baseProject.showcase);
  const [project, githubActivity, readme] = await Promise.all([
    baseProject.private ? baseProject : enrichProjectActivity(baseProject),
    baseProject.private ? null : getProjectActivityTimeline(slug),
    !baseProject.private && !baseProject.siteOnly
      ? fetchReadme(baseProject.repoName, baseProject.repoOwner, [
          baseProject.displayName,
        ])
      : null,
  ]);

  const categoryEntry = categoryMeta[project.category];
  const meta = categoryEntry && {
    ...categoryEntry,
    label: capabilityLabel(project, categoryEntry.label),
  };
  const hasDemo = isProjectLive(project);
  const embedUrl = project.liveUrl || project.demoUrl || "";
  const isExternalEmbed =
    hasDemo && embedUrl.startsWith("http") && !project.private;
  const useIframeEmbed =
    isExternalEmbed && !project.demoOffline && project.embeddable === true;

  const accentColor = capabilityAccent(project, catColors);

  const relatedProjects = allProjects
    .filter((p) => p.capability === project.capability && p.slug !== project.slug)
    .slice(0, 3);

  const pageStyle = {
    "--dossier-accent": accentColor,
  } as CSSProperties;

  const mediaSection = (
    <ProjectMediaSection
      media={project.media}
      title={project.displayName}
      slug={project.slug}
      fallbackPoster={
        isShowcaseEligible(project.slug) ? (
          <ThemedPoster
            slug={project.slug}
            name={project.displayName}
            capability={project.capability}
            accent={accentColor}
          />
        ) : undefined
      }
    />
  );

  const demoSection =
    hasDossierDemo(slug) || useIframeEmbed ? (
      <>
        <DossierDemoSection slug={slug} />
        {useIframeEmbed && embedUrl && (
          <PageShell className="dossier-page__demo">
            <MediaFrame caption={embedUrl.replace(/^https?:\/\//, "")}>
              <DemoEmbed
                url={embedUrl}
                title={project.displayName}
                embeddable
              />
            </MediaFrame>
          </PageShell>
        )}
      </>
    ) : undefined;

  const activitySection =
    !project.private && githubActivity ? (
      <DossierActivityTimeline
        project={toClientProject(project)}
        activity={githubActivity}
      />
    ) : undefined;

  return (
    <article className="dossier-page animate-fade-up" style={pageStyle}>
      <ProjectHero
        project={project}
        accentColor={accentColor}
        meta={meta}
        registryIndex={registryIndex}
      />

      <PageShell className="dossier-page__explain">
        <DossierSection
          title="At a glance"
          id={`dossier-about-${project.slug}`}
          surface="glass"
        >
          <ShowcaseExplainer project={project} accentColor={accentColor} />
        </DossierSection>
      </PageShell>

      <DossierEvidence measured={project.measured} />

      <DossierBody
        project={project}
        accentColor={accentColor}
        readme={readme}
        hasShowcase={hasShowcase}
        relatedProjects={relatedProjects}
        media={mediaSection}
        demo={demoSection}
        activity={activitySection}
      />

      <ComponentsList components={componentsOf(slug)} />

      <DossierFooterNav prev={prevProject} next={nextProject} />
    </article>
  );
}
