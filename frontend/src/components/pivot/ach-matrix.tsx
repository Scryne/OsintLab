"use client";

import { useState } from "react";
import { Check, Circle, Minus, X, type LucideIcon } from "lucide-react";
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
/* Şekil ve doku renkten önce konuşur: tutarlı düz ve dolu, tutarsız yarım taralı, çok tutarsız dolu
 * uyarı rengi ve çarpı, tartılmamış yalnız kesik çerçeve. Puan çubuğunun tonları burada kullanılmaz. */
const CELL: Record<Stance | "NONE", { label: string; cls: string; Icon: LucideIcon }> = {
  SUPPORTS: { label: "Tutarlı", cls: "bg-[#ffffff1f] text-foreground", Icon: Check },
  WEAKENS: { label: "Tutarsız", cls: "dolgu-tutarsiz text-foreground", Icon: Minus },
  REFUTES: { label: "Çok tutarsız", cls: "bg-karsi font-medium text-karar-ink", Icon: X },
  NONE: { label: "Tartılmadı", cls: "border border-dashed border-line-strong text-text-tertiary", Icon: Circle },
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
  // Ayırt eden kanıt üstte, hiç tartılmamış olan altta: karar ilk satırlarda okunur.
  const weight = (e: (typeof data.evidence)[number]) => (e.diagnostic ? 100 : 0) + hyps.filter((h) => e.cells[h.id]).length;
  const evidence = [...data.evidence].sort((a, b) => weight(b) - weight(a));
  const least = hyps[0].inconsistency;
  const tied = hyps.filter((h) => h.inconsistency === least).length;
  const worst = Math.max(1, ...hyps.map((h) => h.inconsistency));
  const verdict = tied === hyps.length ? "ötekilerle eşit" : tied > 1 ? "en az tutarsız, eşit" : data.unassessed_cells > 0 ? "şimdilik en az tutarsız" : "en az tutarsız";
  const isLead = (h: { inconsistency: number }) => tied < hyps.length && h.inconsistency === least;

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
          En olası hipotez en çok desteklenen değil, en az tutarsız olandır; en solda o durur. Çok tutarsız kanıt iki sayılır.
          {data.unassessed_cells > 0 && ` ${fmtInt(data.unassessed_cells)} hücre tartılmadı, sıralama kesin değil.`}
          {!readOnly && " Bir hücreye bastıkça duruşu değişir."}
        </>
      }
    >
      <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Rakip hipotezler matrisi, yatay kaydırılabilir">
        <table className="w-full border-separate border-spacing-x-2 border-spacing-y-1.5 text-left">
          <thead>
            <tr>
              <th scope="col" className="field-label min-w-32 pr-2 pb-2 align-bottom">Kanıt</th>
              {hyps.map((h) => (
                <th key={h.id} scope="col" className={cn("h-px min-w-36 rounded-t-xl p-0 align-top font-normal sm:min-w-44", isLead(h) && "bg-[#ffffff14] shadow-[inset_0_1px_0_#ffffff24]")}>
                  <span className="flex h-full flex-col p-3">
                    {isLead(h) && <span className="mb-1.5 text-sm font-semibold">{verdict[0].toLocaleUpperCase("tr") + verdict.slice(1)}</span>}
                    <span className="line-clamp-4 leading-snug font-medium" title={h.text}>{h.text}</span>
                    <span className="mt-auto flex items-end gap-3 pt-3">
                      <span className="text-3xl leading-none font-medium tabular-nums">{h.inconsistency}</span>
                      <span className="text-sm leading-tight text-text-secondary tabular-nums">
                        tutarsızlık
                        <span className="block text-text-tertiary">
                          {h.supporting} tutarlı{h.unassessed > 0 && `, ${h.unassessed} boş`}
                        </span>
                      </span>
                    </span>
                    {/* Yük: hipotezin taşıdığı tutarsızlık, en ağırına göre. */}
                    <span aria-hidden className="mt-2.5 block h-2 overflow-hidden rounded-full bg-[#0000003d]">
                      <span className="block h-full rounded-full bg-karsi" style={{ width: `${(h.inconsistency / worst) * 100}%` }} />
                    </span>
                  </span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {evidence.map((e) => (
              <tr key={e.id}>
                <th scope="row" className="max-w-64 min-w-32 py-1.5 pr-2 align-middle font-normal">
                  <span className="block leading-snug wrap-anywhere">{fileName(e.name)}</span>
                  <span className="text-sm text-text-tertiary">{e.diagnostic ? e.evidence_type : `${e.evidence_type}, ayırt edici değil`}</span>
                </th>
                {hyps.map((h) => {
                  const stance = (e.cells[h.id] ?? null) as Stance | null;
                  const { label, cls, Icon } = CELL[stance ?? "NONE"];
                  const tile = cn("flex h-12 w-full items-center gap-2 rounded-lg px-3 text-left leading-tight", cls, !e.diagnostic && "opacity-60");
                  const body = (
                    <>
                      <Icon aria-hidden className="size-4 shrink-0" strokeWidth={stance ? 3 : 1.5} />
                      {label}
                    </>
                  );
                  return (
                    <td key={h.id} className="p-0">
                      {readOnly ? (
                        <span className={tile}>{body}</span>
                      ) : (
                        <button
                          type="button"
                          disabled={busy === `${e.id}:${h.id}`}
                          onClick={() => cycle(e.id, h.id, stance)}
                          aria-label={`${e.name}, ${h.text}: ${label}. Değiştirmek için bas.`}
                          className={cn(tile, "transition-[box-shadow] hover:ring-2 hover:ring-[#ffffff4d] disabled:opacity-60")}
                        >
                          {body}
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
