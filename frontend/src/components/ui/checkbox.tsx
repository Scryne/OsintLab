"use client";

import { Check, Minus } from "lucide-react";
import { cn } from "@/lib/utils";

/** Yerel `<input type="checkbox">` üzerine kurulu: klavye ve ekran okuyucu davranışı tarayıcıdan
 * gelir. Dokunma alanı görünen kutudan büyüktür (24 px). */
export function Checkbox({
  checked,
  indeterminate = false,
  onCheckedChange,
  className,
  tabIndex,
  "aria-label": ariaLabel,
}: {
  checked: boolean;
  indeterminate?: boolean;
  onCheckedChange: (checked: boolean) => void;
  className?: string;
  tabIndex?: number;
  "aria-label": string;
}) {
  const active = checked || indeterminate;
  const Icon = checked ? Check : Minus;
  return (
    <span className={cn("relative inline-flex size-4 shrink-0", className)}>
      <input
        type="checkbox"
        checked={checked}
        tabIndex={tabIndex}
        aria-label={ariaLabel}
        aria-checked={indeterminate ? "mixed" : checked}
        onChange={(e) => onCheckedChange(e.target.checked)}
        className="peer absolute -inset-1 z-10 cursor-pointer opacity-0"
      />
      <span
        aria-hidden
        className={cn(
          "flex size-4 items-center justify-center rounded-sm border transition-colors peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ring",
          active
            ? "border-primary bg-primary text-primary-foreground"
            : "border-line-strong bg-[#00000038] peer-hover:border-text-secondary"
        )}
      >
        {active && <Icon className="size-3" strokeWidth={3} />}
      </span>
    </span>
  );
}
