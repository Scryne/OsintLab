"use client";

import { PARTS } from "@/lib/basis";
import { fmtScore } from "@/lib/format";
import type { ClaimBasis, PartKey } from "@/lib/types";
import { cn } from "@/lib/utils";

export const ESIK = [0.45, 0.65, 0.85] as const;

type Parts = Partial<Record<PartKey, number>>;
const total = (p: Parts) => PARTS.reduce((a, x) => a + (p[x.key] ?? 0), 0);

/** Puan çubuğu: tamamı 1,00. Dolu kısım puanın dört katkısıdır, boş kısım eksiğidir. `after` verilirse
 * öneri uygulandığında eklenecek pay kesik kenarla gösterilir; `esikler` 0,45 · 0,65 · 0,85'i çizer. */
export function ScoreBar({
  confidence,
  basis,
  after,
  contradicted = false,
  esikler = false,
  className,
}: {
  confidence: number;
  basis?: Pick<ClaimBasis, "parts"> | null;
  after?: Parts | null;
  contradicted?: boolean;
  esikler?: boolean;
  className?: string;
}) {
  const parts: Parts | null = basis?.parts ?? null;
  const sum = parts ? total(parts) : confidence;
  // Çürüten kanıt puanı oranla düşürür; katkılar aynı oranda küçülür, düşen pay ayrıca gösterilir.
  const scale = sum > 0 ? Math.min(1, confidence / sum) : 1;
  const lost = Math.max(0, sum - confidence);
  const width = (v: number) => ({ width: `${Math.max(0, Math.min(1, v)) * 100}%` });
  const named = parts ? PARTS.filter((p) => (parts[p.key] ?? 0) > 0) : [];
  const gain = after ? Math.max(0, total(after) - confidence) : 0;

  return (
    <span
      role="img"
      aria-label={`Güven ${fmtScore(confidence)}${named.length ? `: ${named.map((p) => `${p.label.toLocaleLowerCase("tr")} ${fmtScore((parts?.[p.key] ?? 0) * scale)}`).join(", ")}` : ""}${lost > 0.005 ? `; çürüten kanıt ${fmtScore(lost)} düşürdü` : ""}${gain > 0.001 ? `; bağ kurulursa ${fmtScore(confidence + gain)}` : ""}`}
      className={cn("dolgu-eksik relative flex h-1.5 w-20 shrink-0 overflow-hidden rounded-full", className)}
    >
      {parts ? (
        PARTS.map((p) => {
          const v = (parts[p.key] ?? 0) * scale;
          return v > 0.002 ? <span key={p.key} className={cn("h-full shrink-0 border-r-[1.5px] border-surface", p.fill)} style={width(v)} /> : null;
        })
      ) : (
        <span className={cn("h-full shrink-0", contradicted ? "dolgu-karsi" : "dolgu-kaynak")} style={width(confidence)} />
      )}
      {gain > 0.001 && <span className="h-full shrink-0 rounded-r-full border border-dashed border-karar bg-[#ffffff1f]" style={width(gain)} />}
      {lost > 0.005 && <span className="dolgu-karsi h-full shrink-0" style={width(lost)} />}
      {esikler && ESIK.map((t) => <span key={t} aria-hidden className="absolute inset-y-0 w-0.5 bg-background" style={{ left: `${t * 100}%` }} />)}
    </span>
  );
}

/** Bağ kurulunca kazanılacak payın dökümü. Toplam API'nin söylediğidir; bir doğrulayan iddia en çok 0,05
 * katar (`backend/app/confidence.py`), gerisi bağımsız kaynaktandır. */
export function sonrasi(basis: Pick<ClaimBasis, "parts"> | undefined, confidence: number, projected: number | null): Record<PartKey, number> | null {
  if (!basis || projected == null || projected <= confidence) return null;
  const { parts } = basis;
  const gain = projected - confidence;
  const from = Math.min(0.05, gain, Math.max(0, 0.15 - parts.corroboration));
  return { ...parts, corroboration: parts.corroboration + from, independence: parts.independence + gain - from };
}

/** Katkının renk örneği: hesap satırında ve açıklamada aynı parça. */
export function Dolgu({ kind, className }: { kind: PartKey | "eksik" | "karsi"; className?: string }) {
  const fill = kind === "eksik" ? "dolgu-eksik ring-1 ring-[#ffffff33]" : kind === "karsi" ? "dolgu-karsi" : PARTS.find((p) => p.key === kind)!.fill;
  return <span aria-hidden className={cn("inline-block size-2.5 shrink-0 rounded-[3px]", fill, className)} />;
}
