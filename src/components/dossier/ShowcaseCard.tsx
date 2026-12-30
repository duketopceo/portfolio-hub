import type { ReactNode } from "react";
import type { ProjectShowcase } from "@/lib/types";
import { EvidencePanel, SurveyPlate } from "@/components/design";

function ShowcaseField({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <div className="dossier-showcase__field">
      <div className="dossier-showcase__label">{label}</div>
      {children}
    </div>
  );
}

function ShowcaseText({ children }: { children: string }) {
  return <p className="dossier-showcase__body">{children}</p>;
}

/**
 * Hand-written card for private entries. Renders `showcase` fields only:
 * no fetched text, no repo link, no activity data.
 */
export function ShowcaseCard({ showcase }: { showcase: ProjectShowcase }) {
  const fields: Array<{ label: string; content: ReactNode }> = [
    {
      label: "What it is",
      content: <ShowcaseText>{showcase.whatItIs}</ShowcaseText>,
    },
    {
      label: "Who it is for",
      content: <ShowcaseText>{showcase.whoItsFor}</ShowcaseText>,
    },
    {
      label: "What Luke built",
      content: <ShowcaseText>{showcase.whatLukeBuilt}</ShowcaseText>,
    },
    {
      label: "Status",
      content: <ShowcaseText>{showcase.status}</ShowcaseText>,
    },
    {
      label: "Stack",
      content: (
        <ul className="dossier-showcase__stack">
          {showcase.stack.map((s) => (
            <li key={s} className="dossier-showcase__chip">
              {s}
            </li>
          ))}
        </ul>
      ),
    },
  ];

  const extra: Array<[string, string | undefined]> = [
    ["Problem", showcase.problem],
    ["Approach", showcase.approach],
    ["Architecture", showcase.architecture],
    ["Outcomes", showcase.outcomes],
  ];

  for (const [label, text] of extra) {
    if (text) {
      fields.push({
        label,
        content: <ShowcaseText>{text}</ShowcaseText>,
      });
    }
  }

  return (
    <SurveyPlate
      className="dossier-page__showcase"
      metadata={["Showcase", "Private source"]}
    >
      <EvidencePanel
        eyebrow="Hand-written"
        title="Project showcase"
        trackAs="Showcase card"
        description="Written for this page. The source stays private."
      >
        <div className="dossier-showcase__grid">
          {fields.map(({ label, content }) => (
            <ShowcaseField key={label} label={label}>
              {content}
            </ShowcaseField>
          ))}
        </div>
      </EvidencePanel>
    </SurveyPlate>
  );
}
