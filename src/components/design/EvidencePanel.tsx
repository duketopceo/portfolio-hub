import { useId, type ReactNode } from "react";
import { cx } from "./cx";
import { SectionHeading } from "./SectionHeading";

export function EvidencePanel({
  eyebrow,
  title,
  description,
  children,
  className,
  labelledBy,
  trackAs,
  id,
}: {
  eyebrow?: ReactNode;
  title: ReactNode;
  description?: ReactNode;
  children: ReactNode;
  className?: string;
  /** The heading id. A stable id is generated when omitted. */
  labelledBy?: string;
  /** Stable Umami section name for dossier-section-view impressions. */
  trackAs?: string;
  id?: string;
}) {
  const generatedId = useId();
  const headingId = labelledBy ?? `ds-evidence-${generatedId}`;

  return (
    <section
      id={id}
      className={cx("ds-evidence", className)}
      aria-labelledby={headingId}
      data-umami-section={trackAs}
    >
      <SectionHeading
        id={headingId}
        classPrefix="ds-evidence"
        eyebrow={eyebrow}
        title={title}
        description={description}
      />
      <div className="ds-evidence__grid">{children}</div>
    </section>
  );
}
