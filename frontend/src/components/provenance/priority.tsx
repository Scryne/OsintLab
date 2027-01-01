import { cn } from "@/lib/utils";
import type { Priority } from "@/lib/types";

/** Öncelik ölçeği "ne kadar acil" sorusudur; güven yelpazesinden ayrı ailededir (DESIGN.md "Colors"). */
export const PRIORITY_ORDER: Priority[] = ["CRITICAL", "HIGH", "MEDIUM", "LOW", "INFO"];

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

/** Öncelik: adı yazan küçük etiket. Renk yalnız yüksek ve kritik için uyarı tonuna döner. */
export function PriorityBadge({ priority, className }: { priority: Priority; className?: string }) {
  const urgent = priority === "HIGH" || priority === "CRITICAL";
  return (
    <span className={cn("inline-flex items-center rounded-md px-2.5 py-0.5 text-sm leading-5 font-medium whitespace-nowrap", urgent ? "bg-karsi/15" : "bg-[#ffffff14]", className)} style={{ color: PRIORITY_TEXT_VAR[priority] }}>
      {PRIORITY_LABEL_TR[priority]}
    </span>
  );
}
