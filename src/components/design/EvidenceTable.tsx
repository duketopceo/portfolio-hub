import type { ReactNode } from "react";
import { cx } from "./cx";
import { MetricRow, type MetricRowProps } from "./MetricRow";

export interface EvidenceRecord extends MetricRowProps {
  id?: string;
}

/**
 * A semantic description list for measured evidence. Empty inputs render
 * nothing so callers never need an "N/A" placeholder.
 */
export function EvidenceTable({
  records = [],
  className,
  ariaLabel,
  disclosureLabel,
}: {
  records?: readonly EvidenceRecord[];
  className?: string;
  ariaLabel?: string;
  disclosureLabel?: ReactNode;
}) {
  if (records.length === 0) return null;

  return (
    <dl className={cx("ds-evidence-table", className)} aria-label={ariaLabel}>
      {records.map((record, index) => {
        const { id, ...metric } = record;
        return (
          <MetricRow
            key={id ?? index}
            {...metric}
            disclosureLabel={metric.disclosureLabel ?? disclosureLabel}
          />
        );
      })}
    </dl>
  );
}
