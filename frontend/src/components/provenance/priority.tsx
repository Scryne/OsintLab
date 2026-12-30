import { cn } from "@/lib/utils";
import type { Priority } from "@/lib/types";

/** Öncelik ölçeği "ne kadar acil" sorusudur; güven yelpazesinden ayrı ailededir (DESIGN.md "Colors"). */
export const PRIORITY_ORDER: Priority[] = ["CRITICAL", "HIGH", "MEDIUM", "LOW", "INFO"];

export const PRIORITY_COLOR_VAR: Record<Priority, string> = {
  CRITICAL: "var(--priority-critical)",
  HIGH: "var(--priority-high)",
  MEDIUM: "var(--priority-medium)",
  LOW: "var(--priority-low)",
  INFO: "var(--priority-info)",
};

/** Küçük yazıda okunur ton. */
export const PRIORITY_TEXT_VAR: Record<Priority, string> = {
  CRITICAL: "var(--priority-critical-text)",
  HIGH: "var(--priority-high-text)",
  MEDIUM: "var(--priority-medium-text)",
  LOW: "var(--priority-low-text)",
  INFO: "var(--priority-info-text)",
};

export const PRIORITY_LABEL_TR: Record<Priority, string> = {
  CRITICAL: "Kritik",
  HIGH: "Yüksek",
  MEDIUM: "Orta",
  LOW: "Düşük",
  INFO: "Bilgi",
};

/** Öncelik: dolu kare + ad. Kare sayısı değil rengi ve adı okunur; zemin boyanmaz. */
export function PriorityBadge({ priority, className }: { priority: Priority; className?: string }) {
  return (
    <span
      className={cn("inline-flex items-center gap-1.5 font-display text-[0.8125rem] leading-5 font-semibold whitespace-nowrap", className)}
      style={{ color: PRIORITY_TEXT_VAR[priority] }}
    >
      <span aria-hidden className="size-2" style={{ backgroundColor: PRIORITY_COLOR_VAR[priority] }} />
      {PRIORITY_LABEL_TR[priority]}
    </span>
  );
}
