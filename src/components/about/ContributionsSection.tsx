import { SectionHeading } from "@/components/design";
import {
  SelectedMergedContributions,
  UpstreamDisclosure,
} from "@/components/UpstreamContributions";
import type { UpstreamContributionsData } from "@/lib/upstream";

/** "Open-source contributions" block for /about#contributions. The default
 *  narrative shows selected merged work; full tables and fallback states stay
 *  inside a native disclosure. */
export function ContributionsSection({
  data,
}: {
  data: UpstreamContributionsData | null;
}) {
  return (
    <section
      id="contributions"
      className="cosmic-page-section"
      aria-labelledby="contributions-heading"
    >
      <SectionHeading
        eyebrow="Upstream"
        title={<span id="contributions-heading">Open-source contributions</span>}
        description="Work sent to other people's projects. Public repositories only."
      />
      <SelectedMergedContributions data={data} />
      <UpstreamDisclosure data={data} />
    </section>
  );
}
