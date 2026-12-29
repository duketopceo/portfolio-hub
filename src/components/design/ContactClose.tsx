import { useId, type ReactNode } from "react";
import { ActionRow } from "./ActionRow";
import { cx } from "./cx";

export function ContactClose({
  id,
  eyebrow,
  title,
  children,
  actions,
  className,
}: {
  id?: string;
  eyebrow?: ReactNode;
  title: ReactNode;
  children: ReactNode;
  actions?: ReactNode;
  className?: string;
}) {
  const generatedId = useId();
  const headingId = `${id ?? `contact-close-${generatedId}`}-heading`;

  return (
    <section
      id={id}
      className={cx("ds-contact-close", className)}
      aria-labelledby={headingId}
    >
      {eyebrow && <p className="ds-contact-close__eyebrow">{eyebrow}</p>}
      <h2 id={headingId} className="ds-contact-close__title">
        {title}
      </h2>
      <div className="ds-contact-close__body">{children}</div>
      {actions && (
        <ActionRow className="ds-contact-close__actions">{actions}</ActionRow>
      )}
    </section>
  );
}
