/** A rubric's grades as the form edits them: a name, the sats it earns and what earns it, one card each. */

import { Trash2 } from "lucide-react";
import { useT } from "../i18n";
import type { GradeRow } from "../lib/rubric";

/** `first` marks the first card, for a tour step. */
export default function GradeCards({ rows, onChange, first }: {
  rows: GradeRow[]; onChange: (rows: GradeRow[]) => void; first?: Record<string, string>;
}) {
  const t = useT();
  const set = (i: number, patch: Partial<GradeRow>) => onChange(rows.map((r, j) => (j === i ? { ...r, ...patch } : r)));
  return (
    <>
      {rows.map((row, i) => (
        <div key={i} className="grade-card" {...(i === 0 ? first : {})}>
          <div className="grade-card-head">
            <input className="field" value={row.name} maxLength={60} onChange={(e) => set(i, { name: e.target.value })}
              placeholder={t("form.gradeName")} aria-label={t("form.gradeNumber", { n: i + 1 })} />
            <input className="field num text-right sats-field" value={row.sats} inputMode="numeric" onChange={(e) => set(i, { sats: e.target.value })}
              placeholder="sats" aria-label={t("form.gradeSats")} />
            <button type="button" className="icon-btn" onClick={() => onChange(rows.filter((_, j) => j !== i))}
              aria-label={t("form.removeGrade")} title={t("form.removeGrade")}>
              <Trash2 size={16} aria-hidden />
            </button>
          </div>
          <input className="field" value={row.criteria} maxLength={500} onChange={(e) => set(i, { criteria: e.target.value })}
            placeholder={t("form.gradeCriteria")} aria-label={t("form.gradeCriteria")} />
        </div>
      ))}
    </>
  );
}
