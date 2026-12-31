import type { ReactNode } from "react";
import { cx } from "./cx";

export interface MetricRowProps {
  label: ReactNode;
  value: ReactNode;
  className?: string;
  /** How the value was measured. */
  method?: ReactNode;
  /** Where the recorded value came from. */
  source?: ReactNode;
  /** Optional public destination for the source. */
  sourceHref?: string;
  /** ISO date for the measurement. */
  measuredOn?: string;
  /** Label for the native method/source/date disclosure. */
  disclosureLabel?: ReactNode;
}

export function MetricRow({
  label,
  value,
  className,
  method,
  source,
  sourceHref,
  measuredOn,
  disclosureLabel = "Method, source and date",
}: MetricRowProps) {
  const hasDisclosure = Boolean(method || source || measuredOn);

  return (
    <div className={cx("ds-metric-row", className)}>
      <dt className="ds-metric-row__label">{label}</dt>
      <dd className="ds-metric-row__value">
        <span className="ds-metric-row__value-text">{value}</span>
        {hasDisclosure && (
          <details className="ds-metric-row__disclosure">
            <summary>{disclosureLabel}</summary>
            <dl className="ds-metric-row__disclosure-list">
              {method && (
                <div className="ds-metric-row__disclosure-row">
                  <dt>Method</dt>
                  <dd>{method}</dd>
                </div>
              )}
              {source && (
                <div className="ds-metric-row__disclosure-row">
                  <dt>Source</dt>
                  <dd>
                    {sourceHref ? (
                      <a href={sourceHref} rel="noopener noreferrer">
                        {source}
                      </a>
                    ) : (
                      source
                    )}
                  </dd>
                </div>
              )}
              {measuredOn && (
                <div className="ds-metric-row__disclosure-row">
                  <dt>Measured</dt>
                  <dd>
                    <time dateTime={measuredOn}>{measuredOn}</time>
                  </dd>
                </div>
              )}
            </dl>
          </details>
        )}
      </dd>
    </div>
  );
}
