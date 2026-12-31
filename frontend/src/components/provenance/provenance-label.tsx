import { GitBranch, Pencil, Quote, Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";
import type { ProvenanceLabel } from "@/lib/types";

/** Menşe ayrımı (Q15). Bilinçli olarak renkle değil çizgi stiliyle ve ikonla: üçüncü bir renk
 * sistemi güven ve öncelik ölçeklerini sulandırırdı. */
const CONFIG: Record<ProvenanceLabel, { label: string; icon: typeof Quote; border: string; italic?: boolean }> = {
  SOURCE_FACT: { label: "KAYNAK OLGUSU", icon: Quote, border: "border-l-2 border-solid" },
  SYSTEM_INFERENCE: { label: "SİSTEM ÇIKARIMI", icon: GitBranch, border: "border-l-2 border-dashed" },
  AI_ANALYSIS: { label: "YZ ANALİZİ", icon: Sparkles, border: "border-l-2 border-dotted", italic: true },
  USER_INTERPRETATION: { label: "KULLANICI YORUMU", icon: Pencil, border: "border-l-4 border-double" },
};

export function ProvenanceLabelTag({ type }: { type: ProvenanceLabel }) {
  const { label, icon: Icon } = CONFIG[type];
  return (
    <span className="inline-flex items-center gap-1.5 font-display text-xs font-medium tracking-wide text-text-tertiary">
      <Icon aria-hidden className="size-3" />
      {label}
    </span>
  );
}

export function ProvenanceBlock({ type, children, className }: { type: ProvenanceLabel; children: React.ReactNode; className?: string }) {
  const cfg = CONFIG[type];
  return (
    <div className={cn("border-text-secondary/70 py-0.5 pl-3.5", cfg.border, className)}>
      <ProvenanceLabelTag type={type} />
      <div className={cn("mt-1 text-base leading-relaxed", cfg.italic && "italic")}>{children}</div>
    </div>
  );
}
