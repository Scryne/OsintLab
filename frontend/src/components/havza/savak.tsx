"use client";

import { PARTS } from "@/lib/basis";
import { fmtScore } from "@/lib/format";
import type { ClaimBasis, PartKey } from "@/lib/types";
import { cn } from "@/lib/utils";

export const ESIK = [0.45, 0.65, 0.85] as const;

type Parts = Partial<Record<PartKey, number>>;
const total = (p: Parts) => PARTS.reduce((a, x) => a + (p[x.key] ?? 0), 0);

/** Savak: 1,00 yüksekliğinde bir kapı. Dolu kısım puanın dört katkısı, taralı kısım eksiğidir; yandaki
 * çentikler 0,45 · 0,65 · 0,85 eşikleri. Kapının boyu değişmez, bu yüzden iki savak yan yana kıyaslanır.
 *
 * `after` verilirse öneri uygulandığındaki döküm çizilir; eklenecek kısım nabız gibi değil, kesik kenarla
 * ayrılır. `kol` verilirse her parça `data-kol` taşır ve akış kolu o parçaya bağlanır. */
export function Savak({
  confidence,
  basis,
  after,
  contradicted = false,
  yatay = false,
  kol,
  className,
}: {
  confidence: number;
  basis?: Pick<ClaimBasis, "parts"> | null;
  after?: Parts | null;
  contradicted?: boolean;
  yatay?: boolean;
  kol?: string;
  className?: string;
}) {
  const parts: Parts | null = basis?.parts ?? null;
  const sum = parts ? total(parts) : confidence;
  // Çürüten kanıt puanı oranla düşürür; katkılar aynı oranda küçülür, düşen pay ayrıca gösterilir.
  const scale = sum > 0 ? Math.min(1, confidence / sum) : 1;
  const lost = Math.max(0, sum - confidence);
  const size = (v: number) => ({ [yatay ? "width" : "height"]: `${Math.max(0, Math.min(1, v)) * 100}%` });

  return (
    <span
      role="img"
      aria-label={`Güven ${fmtScore(confidence)}${parts ? `: ${PARTS.filter((p) => (parts[p.key] ?? 0) > 0).map((p) => `${p.label.toLocaleLowerCase("tr")} ${fmtScore((parts[p.key] ?? 0) * scale)}`).join(", ")}` : ""}${lost > 0.005 ? `; çürüten kanıt ${fmtScore(lost)} düşürdü` : ""}${after ? `; bağ kurulursa ${fmtScore(total(after))}` : ""}`}
      data-kol={kol}
      className={cn(
        "dolgu-eksik relative isolate bg-[#0f333b] flex shrink-0 overflow-hidden rounded-xs ring-1 ring-[#ffffff2b]",
        yatay ? "h-3 w-20 flex-row" : "h-16 w-7 flex-col",
        className
      )}
    >
      {parts ? (
        PARTS.map((p) => {
          const now = (parts[p.key] ?? 0) * scale;
          const next = after ? Math.max(0, (after[p.key] ?? 0) - now) : 0;
          if (now + next < 0.002) return null;
          return (
            <span key={p.key} data-kol={kol ? `${kol}/${p.key}` : undefined} className={cn("flex shrink-0", yatay ? "h-full flex-row border-r border-[#0b2a30]" : "w-full flex-col border-b border-[#0b2a30]")} style={size(now + next)}>
              {now > 0.001 && <span className={cn("shrink-0", p.fill, yatay ? "h-full" : "w-full")} style={{ [yatay ? "width" : "height"]: `${(now / (now + next)) * 100}%` }} />}
              {next > 0.001 && <span className={cn("min-h-0 min-w-0 flex-1 opacity-75 outline-1 -outline-offset-1 outline-karar outline-dashed", p.fill)} />}
            </span>
          );
        })
      ) : (
        <span className={cn("shrink-0 bg-line-strong", yatay ? "h-full" : "w-full")} style={size(confidence)} />
      )}
      {lost > 0.005 && <span className={cn("dolgu-karsi shrink-0", yatay ? "h-full" : "w-full")} style={size(lost)} />}
      {ESIK.map((t) => (
        <span
          key={t}
          aria-hidden
          className={cn("absolute z-10 bg-[#f1f5efb3]", yatay ? "bottom-0 h-1 w-px" : "right-0 h-px w-1.5")}
          style={{ [yatay ? "left" : "top"]: `${t * 100}%` }}
        />
      ))}
      {contradicted && <span aria-hidden className={cn("absolute z-10 bg-karsi", yatay ? "inset-x-0 top-0 h-0.5" : "inset-y-0 left-0 w-1")} />}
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

/** Dolgunun küçük örneği: hesap satırında ve lejantta aynı parça. */
export function Dolgu({ kind, className }: { kind: PartKey | "eksik" | "karsi"; className?: string }) {
  const fill = kind === "eksik" ? "dolgu-eksik ring-1 ring-[#ffffff2b]" : kind === "karsi" ? "dolgu-karsi" : PARTS.find((p) => p.key === kind)!.fill;
  return <span aria-hidden className={cn("inline-block h-3.5 w-5 shrink-0 rounded-xs", fill, className)} />;
}
