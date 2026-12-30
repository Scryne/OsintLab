import { cn } from "@/lib/utils";
import { fmtScore, fmtSigned } from "@/lib/format";
import type { SignalReason } from "@/lib/types";

/** Liste satırındaki sinyal: sayı + 0–1 çubuk, çentik eşikte. Renksiz: sinyal bir öncelik sırasıdır,
 * güven değildir. */
export function SignalMeter({ score, threshold, className }: { score: number; threshold: number; className?: string }) {
  const high = score >= threshold;
  return (
    <span className={cn("flex w-12 shrink-0 flex-col items-end gap-1", className)}>
      <span className={cn("font-display text-[0.9375rem] leading-none tabular-nums", high ? "font-semibold text-foreground" : "text-text-tertiary")}>
        <span className="sr-only">sinyal </span>
        {fmtScore(score)}
      </span>
      <span aria-hidden className="relative h-[3px] w-full bg-line">
        <span className={cn("absolute inset-y-0 left-0", high ? "bg-foreground" : "bg-line-strong")} style={{ width: `${Math.min(100, Math.max(0, score * 100))}%` }} />
        <span className="absolute -inset-y-0.5 w-px bg-text-secondary" style={{ left: `${threshold * 100}%` }} />
      </span>
    </span>
  );
}

/** Sinyal hesabı: her gerekçe ağırlığıyla bir satır, altta toplam. */
export function SignalAccount({ reasons, score, threshold }: { reasons: SignalReason[]; score: number; threshold: number }) {
  const sum = reasons.reduce((a, r) => a + r.weight, 0);
  const clamped = Math.abs(sum - score) > 0.005;
  return (
    <table className="w-full text-sm">
      <caption className="sr-only">Sinyal puanının gerekçeleri</caption>
      <tbody className="divide-y divide-line">
        {reasons.length === 0 && (
          <tr>
            <td colSpan={2} className="py-2 text-text-secondary">
              Hiçbir sinyal yok: bilinen bir varlığa değmiyor, tanınan bir kaynaktan gelmiyor.
            </td>
          </tr>
        )}
        {reasons.map((r, i) => (
          <tr key={`${r.code}-${i}`}>
            <td className="py-2 pr-4 leading-snug text-pretty text-text-secondary">{r.text}</td>
            <td className={cn("w-16 py-2 text-right align-top font-display tabular-nums", r.weight < 0 ? "text-priority-high-text" : r.weight === 0 ? "text-text-tertiary" : "text-foreground")}>
              {r.weight === 0 ? "not" : fmtSigned(r.weight)}
            </td>
          </tr>
        ))}
      </tbody>
      <tfoot>
        <tr className="border-t border-line-strong">
          <th scope="row" className="py-2 pr-4 text-left font-medium">
            Sinyal{" "}
            <span className="font-normal text-text-tertiary">
              {score >= threshold ? `eşiğin (${fmtScore(threshold)}) üstünde` : `eşiğin (${fmtScore(threshold)}) altında`}
              {clamped && ", 0 ile 1 arasına sınırlandı"}
            </span>
          </th>
          <td className="py-2 text-right font-display text-base font-semibold tabular-nums">{fmtScore(score)}</td>
        </tr>
      </tfoot>
    </table>
  );
}
