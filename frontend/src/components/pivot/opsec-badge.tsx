import { cn } from "@/lib/utils";
import type { Opsec } from "@/lib/types-pivot";

/** İzin kime göründüğü. "Aktif" hedefe istek atar; dikkat işareti olduğu için öncelik ailesindendir. */
const VIEW: Record<Opsec, { label: string; title: string; cls: string }> = {
  PASSIVE: { label: "Pasif", title: "Hedefe istek gitmez, üçüncü bir kaynağa sorulur.", cls: "text-text-secondary" },
  LOCAL: { label: "Yerel", title: "Bu bilgisayardan dışarı istek çıkmaz.", cls: "text-text-secondary" },
  ACTIVE: { label: "Aktif", title: "Hedefin sunucusuna istek gider, kayıtlarında görünürsün.", cls: "text-priority-high-text" },
};

export function OpsecBadge({ opsec, title, className }: { opsec: Opsec; title?: string; className?: string }) {
  const v = VIEW[opsec];
  return (
    <span title={title || v.title} className={cn("inline-flex items-center gap-1.5 font-display text-[0.8125rem] font-medium whitespace-nowrap", v.cls, className)}>
      <span aria-hidden className={cn("size-2 border border-current", opsec === "ACTIVE" && "bg-current")} />
      {v.label}
    </span>
  );
}
