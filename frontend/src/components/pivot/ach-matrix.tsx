"use client";

import { useState } from "react";
import { api } from "@/lib/api";
import { errText, fileName, fmtInt } from "@/lib/format";
import { useApi } from "@/lib/use-api";
import { Section } from "@/components/desk/page";
import { ErrorState } from "@/components/ui/state";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/utils";

type Stance = "SUPPORTS" | "WEAKENS" | "REFUTES";

// Hücreye basıldıkça döner: tartılmadı, tutarlı, tutarsız, çok tutarsız, tartılmadı.
const NEXT: Record<string, Stance | null> = { "": "SUPPORTS", SUPPORTS: "WEAKENS", WEAKENS: "REFUTES", REFUTES: null };
const CELL: Record<Stance, { label: string; cls: string }> = {
  SUPPORTS: { label: "tutarlı", cls: "text-confidence-supported-text" },
  WEAKENS: { label: "tutarsız", cls: "text-foreground" },
  REFUTES: { label: "çok tutarsız", cls: "text-confidence-contradicted-text" },
};

/** Rakip hipotezler analizi (Heuer, ACH). Satırlar kanıt, sütunlar hipotez. En olası hipotez en çok
 * desteklenen değil en az tutarsız olandır (çürüten 2, zayıflatan 1 puan); tartılmamış hücreler
 * sayılır. Bütün hipotezlere aynı duruşu taşıyan kanıt ayırt edici değildir. */
export function AchMatrix({ investigationId, revision, readOnly, onChanged }: { investigationId: string; revision: string; readOnly: boolean; onChanged: () => void }) {
  const toast = useToast();
  const { data, error, reload } = useApi(() => api.investigations.ach(investigationId), [investigationId, revision]);
  const [busy, setBusy] = useState<string | null>(null);

  if (error) return <ErrorState error={error} onRetry={reload} />;
  if (!data || data.hypotheses.length < 2 || data.evidence.length === 0) return null;
  const hyps = [...data.hypotheses].sort((a, b) => data.ranking.indexOf(a.id) - data.ranking.indexOf(b.id));
  const lead = hyps[0].inconsistency < hyps[1].inconsistency && data.unassessed_cells === 0;

  async function cycle(evidenceId: string, hypothesisId: string, current: Stance | null) {
    const next = NEXT[current ?? ""];
    setBusy(`${evidenceId}:${hypothesisId}`);
    try {
      if (next) await api.investigations.linkHypothesisEvidence(hypothesisId, evidenceId, next);
      else await api.investigations.unlinkHypothesisEvidence(hypothesisId, evidenceId);
      reload();
      onChanged();
    } catch (err) {
      toast(errText(err, "Duruş değiştirilemedi."), "error");
    } finally {
      setBusy(null);
    }
  }

  return (
    <Section
      title="Rakip hipotezler matrisi"
      hint={
        <>
          En olası hipotez en çok desteklenen değil, en az tutarsız olandır; en solda o durur.
          {data.unassessed_cells > 0 && ` ${fmtInt(data.unassessed_cells)} hücre tartılmadı, sıralama kesin değil.`}
          {!readOnly && " Bir hücreye bastıkça duruşu değişir."}
        </>
      }
    >
      <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Rakip hipotezler matrisi, yatay kaydırılabilir">
        <table className="w-full border-collapse text-left">
          <thead>
            <tr className="border-b border-line-strong align-bottom">
              <th scope="col" className="field-label py-2 pr-4">Kanıt</th>
              {hyps.map((h, i) => (
                <th key={h.id} scope="col" className="min-w-40 py-2 pr-4 font-normal">
                  <span className="line-clamp-3 leading-snug font-medium" title={h.text}>{h.text}</span>
                  <span className="mt-1.5 block text-[0.8125rem] text-text-tertiary tabular-nums">
                    <span className="font-display text-lg font-medium text-foreground">{h.inconsistency}</span> tutarsızlık, {h.supporting} destek
                    {h.unassessed > 0 && `, ${h.unassessed} boş`}
                  </span>
                  {i === 0 && lead && <span className="block text-[0.8125rem] text-text-secondary">en az tutarsız</span>}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {data.evidence.map((e) => (
              <tr key={e.id} className="border-b border-line align-top">
                <th scope="row" className="max-w-64 min-w-44 py-2.5 pr-4 font-normal">
                  <span className="block break-words">{fileName(e.name)}</span>
                  <span className="text-[0.8125rem] text-text-tertiary">{e.diagnostic ? e.evidence_type : `${e.evidence_type}, ayırt edici değil`}</span>
                </th>
                {hyps.map((h) => {
                  const stance = (e.cells[h.id] ?? null) as Stance | null;
                  const view = stance ? CELL[stance] : null;
                  const label = view?.label ?? "tartılmadı";
                  return (
                    <td key={h.id} className="py-1.5 pr-4">
                      {readOnly ? (
                        <span className={cn("inline-block py-1", view?.cls ?? "text-text-tertiary")}>{label}</span>
                      ) : (
                        <button
                          type="button"
                          disabled={busy === `${e.id}:${h.id}`}
                          onClick={() => cycle(e.id, h.id, stance)}
                          aria-label={`${e.name}, ${h.text}: ${label}. Değiştirmek için bas.`}
                          className={cn("-ml-2 min-h-8 rounded-md border border-transparent px-2 text-left hover:border-line-strong hover:bg-line/50 disabled:opacity-60", view?.cls ?? "text-text-tertiary")}
                        >
                          {label}
                        </button>
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Section>
  );
}
