"use client";

import { PARTS, useBasis } from "@/lib/basis";
import { fmtScore } from "@/lib/format";
import { cn } from "@/lib/utils";

/** Bir kaydın iddiaları, küçük: her sütun bir iddia, boyu puanı, renkleri dayanağı. Kaynak, varlık ve
 * soruşturma listelerinde aynı yerde durur; çok sütunlu ve derin olan kayıt gözle bulunur. */
export function Profil({ claims, className, max = 24 }: { claims: { id: string; confidence: number }[]; className?: string; max?: number }) {
  const basis = useBasis(claims);
  if (!claims.length) return <span className={cn("block text-sm text-text-tertiary", className)}>iddia yok</span>;
  const sorted = [...claims].sort((a, b) => b.confidence - a.confidence);
  return (
    <span role="img" aria-label={`${claims.length} iddia, en yükseği ${fmtScore(sorted[0].confidence)}`} className={cn("relative flex h-9 items-start gap-0.5 overflow-hidden", className)}>
      {sorted.slice(0, max).map((c) => {
        const parts = basis.get(c.id)?.parts;
        const sum = parts ? PARTS.reduce((a, p) => a + parts[p.key], 0) : 0;
        const scale = sum ? Math.min(1, c.confidence / sum) : 1;
        return (
          <span key={c.id} className="dolgu-eksik flex h-full w-2 flex-col overflow-hidden rounded-[1px]">
            {parts ? (
              PARTS.map((p) => <span key={p.key} className={cn("w-full shrink-0", p.fill)} style={{ height: `${parts[p.key] * scale * 100}%` }} />)
            ) : (
              <span className="w-full bg-line-strong" style={{ height: `${c.confidence * 100}%` }} />
            )}
          </span>
        );
      })}
      {claims.length > max && <span className="ml-1 text-sm text-text-tertiary">+{claims.length - max}</span>}
    </span>
  );
}
