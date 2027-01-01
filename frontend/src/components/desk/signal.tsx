import { cn } from "@/lib/utils";
import { fmtScore, fmtSigned } from "@/lib/format";
import type { SignalReason } from "@/lib/types";

/** Liste satırındaki sinyal. Sıralama ağırlığıdır, doğruluk olasılığı değildir; güven puanıyla karıştırılmaz. Toplam 1'i geçebilir: çubuğun tamamı listedeki en yüksek puandır (`max`), çentik eşiktir. */
export function SignalMeter({ score, threshold, max, className }: { score: number; threshold: number; max?: number; className?: string }) {
  const top = Math.max(max ?? 1, score, threshold * 1.25);
  const high = score >= threshold;
  return (
    <span className={cn("flex w-16 shrink-0 flex-col items-end gap-1.5", className)}>
      <span className={cn("text-base leading-none font-medium tabular-nums", !high && "opacity-70")}>
        <span className="sr-only">sinyal </span>
        {fmtScore(score)}
      </span>
      <span aria-hidden className="relative h-1 w-full rounded-full bg-current/15">
        <span className={cn("absolute inset-y-0 left-0 rounded-full bg-current", !high && "opacity-55")} style={{ width: `${Math.min(100, Math.max(0, (score / top) * 100))}%` }} />
        <span className="absolute -inset-y-[3px] w-0.5 bg-current outline-1 outline-surface" style={{ left: `${(threshold / top) * 100}%` }} />
      </span>
    </span>
  );
}

/** Sinyal hesabı: her gerekçe ağırlığıyla bir satır, altta toplam. */
export function SignalAccount({ reasons, score, threshold }: { reasons: SignalReason[]; score: number; threshold: number }) {
  const top = Math.max(0.01, ...reasons.map((r) => Math.abs(r.weight)));
  return (
    <table className="w-full text-base">
      <caption className="sr-only">Sinyal puanının gerekçeleri</caption>
      <tbody>
        {reasons.length === 0 && (
          <tr>
            <td colSpan={3} className="py-2 text-text-secondary">
              Hiçbir sinyal yok: bilinen bir varlığa değmiyor, tanınan bir kaynaktan gelmiyor.
            </td>
          </tr>
        )}
        {reasons.map((r, i) => (
          <tr key={`${r.code}-${i}`}>
            <td className="py-1.5 pr-4 leading-snug text-pretty wrap-anywhere text-text-secondary">{r.text}</td>
            <td aria-hidden className="w-24 py-1.5 align-middle max-sm:hidden">
              <span className={cn("block h-1.5 rounded-full", r.weight < 0 ? "bg-karsi" : "bg-text-tertiary")} style={{ width: `${(Math.abs(r.weight) / top) * 100}%` }} />
            </td>
            <td className={cn("w-16 py-1.5 text-right align-top font-display tabular-nums", r.weight < 0 ? "text-priority-high-text" : r.weight === 0 ? "text-text-tertiary" : "text-foreground")}>
              {r.weight === 0 ? "not" : fmtSigned(r.weight)}
            </td>
          </tr>
        ))}
      </tbody>
      <tfoot>
        <tr className="border-t border-line-strong">
          <th scope="row" colSpan={2} className="py-2 pr-4 text-left font-medium">
            Sinyal{" "}
            <span className="font-normal text-text-tertiary">
              {score >= threshold ? `eşiğin (${fmtScore(threshold)}) üstünde` : `eşiğin (${fmtScore(threshold)}) altında`}
              . Sıralama ağırlığı, doğruluk olasılığı değil
            </span>
          </th>
          <td className="py-2 text-right text-xl font-semibold tabular-nums">{fmtScore(score)}</td>
        </tr>
      </tfoot>
    </table>
  );
}
