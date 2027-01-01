"use client";

import { fmtScore } from "@/lib/format";
import { cn } from "@/lib/utils";

/** Bir kaydın iddiaları, küçük sütunlar hâlinde: her sütun bir iddia, boyu puanı. Listede hangi kaydın
 * dayanıklı olduğu gözle bulunur; 0,45 eşiğini geçen sütun parlaktır. */
export function Profil({ claims, className, max = 24 }: { claims: { id: string; confidence: number }[]; className?: string; max?: number }) {
  if (!claims.length) return <span className={cn("block text-sm text-text-tertiary", className)}>iddia yok</span>;
  const sorted = [...claims].sort((a, b) => b.confidence - a.confidence);
  return (
    <span role="img" aria-label={`${claims.length} iddia, en yükseği ${fmtScore(sorted[0].confidence)}`} className={cn("flex h-8 items-end gap-[3px]", className)}>
      {sorted.slice(0, max).map((c) => (
        <span key={c.id} className="flex h-full w-1.5 items-end overflow-hidden rounded-[2px] bg-[#ffffff12]">
          <span className={cn("w-full rounded-[2px]", c.confidence >= 0.45 ? "bg-kaynak" : "bg-belge")} style={{ height: `${c.confidence * 100}%` }} />
        </span>
      ))}
      {claims.length > max && <span className="ml-1 text-sm leading-none text-text-tertiary">+{claims.length - max}</span>}
    </span>
  );
}
