import { ShieldAlert } from "lucide-react";
import type { InjectionHit } from "@/lib/types";

/** `metadata:/Author` gibi yerler "üst veri, /Author" diye okunur; ötekiler backend'den Türkçe gelir. */
const where = (w: string) => (w.startsWith("metadata") ? ["üst veri", w.split(":")[1]].filter(Boolean).join(", ") : w === "body" || w === "text" || w === "raw_content" ? "metin" : w);

/** Toplanan içerikte talimat görünümlü ifade (Q22). Engellemez, yalnızca haber verir: içerik saklanır,
 * hiçbir katman onu komut olarak işlemez. Alıntılar çukur zeminde ve etiketli durur. */
export function InjectionWarning({ hits, compact = false }: { hits: InjectionHit[] | null | undefined; compact?: boolean }) {
  if (!hits || hits.length === 0) return null;
  return (
    <div className="border-l-2 border-priority-high py-0.5 pl-3">
      <p className="flex items-center gap-1.5 text-[0.8125rem] font-medium text-priority-high-text">
        <ShieldAlert aria-hidden className="size-3.5 shrink-0" />
        {hits.length === 1 ? "Bu içerikte talimat görünümlü bir ifade var" : `Bu içerikte talimat görünümlü ${hits.length} ifade var`}
      </p>
      {!compact && (
        <>
          <p className="mt-1 text-[0.8125rem] leading-relaxed text-text-secondary">
            Açık kaynaktan gelen metin komut olarak işlenmez. İçerik engellenmedi, olduğu gibi saklandı.
          </p>
          <ul className="mt-2 flex flex-col gap-1.5">
            {hits.slice(0, 4).map((h, i) => (
              <li key={`${h.where}-${i}`} className="untrusted rounded-md border border-dashed border-line-strong/60 px-2.5 py-2">
                <span className="font-display text-xs text-text-tertiary">Güvenilmeyen içerik: {where(h.where)}</span>
                <p className="mt-0.5 font-mono text-xs leading-relaxed break-words whitespace-pre-wrap">{h.snippet}</p>
              </li>
            ))}
          </ul>
          {hits.length > 4 && <p className="mt-1.5 text-[0.8125rem] text-text-tertiary">ve {hits.length - 4} ifade daha</p>}
        </>
      )}
    </div>
  );
}
