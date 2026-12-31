import type { ReactNode } from "react";
import { cx } from "./cx";

export function SectionHeading({
  eyebrow,
  title,
  description,
  classPrefix = "ds-section",
  id,
  level = 2,
  className,
}: {
  eyebrow?: ReactNode;
  title: ReactNode;
  description?: ReactNode;
  classPrefix?: "ds-section" | "ds-evidence";
  /** Optional anchor on the heading itself, for aria-labelledby consumers. */
  id?: string;
  level?: 2 | 3 | 4;
  className?: string;
}) {
  const Heading = `h${level}` as "h2" | "h3" | "h4";

  return (
    <div className={cx(`${classPrefix}__header`, className)}>
      {eyebrow && <p className={`${classPrefix}__eyebrow`}>{eyebrow}</p>}
      <Heading id={id} className={`${classPrefix}__title`}>
        {title}
      </Heading>
      {description && (
        <p className={`${classPrefix}__description`}>{description}</p>
      )}
    </div>
  );
}
