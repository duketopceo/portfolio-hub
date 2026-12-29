import { EvidenceTable, PageShell, type EvidenceRecord } from "@/components/design";
import type { ProjectMeasure } from "@/lib/types";
import { DossierSection } from "./DossierSection";

/**
 * Recorded measurements for a project (KD4), each with where, when and how it
 * was taken. Rendered only when the entry has measurements; the lead cards link
 * here (`#evidence`), so a figure on a card is always checkable. The records use
 * the shared EvidenceTable so every metric keeps its method/source/date
 * disclosure in valid `<dl>` semantics.
 */
export function DossierEvidence({
  measured,
}: {
  measured: readonly ProjectMeasure[] | undefined;
}) {
  if (!measured || measured.length === 0) return null;

  const records: EvidenceRecord[] = measured.map((m) => ({
    id: `${m.label}-${m.measuredOn}`,
    label: m.label,
    value: m.value,
    method: m.method,
    source: m.source,
    measuredOn: m.measuredOn,
  }));

  return (
    <PageShell className="dossier-page__evidence">
      <DossierSection title="Measured proof" id="evidence">
        <EvidenceTable records={records} ariaLabel="Measured proof" />
      </DossierSection>
    </PageShell>
  );
}
