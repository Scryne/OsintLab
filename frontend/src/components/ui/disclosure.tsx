"use client";

import { useState } from "react";
import { ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

/** Aç/kapa satırı. İçerik ilk açılışta kurulur, yani içindeki veri isteği de ancak o zaman çıkar. */
export function Disclosure({
  label,
  children,
  defaultOpen = false,
  className,
}: {
  label: React.ReactNode;
  children: React.ReactNode;
  defaultOpen?: boolean;
  className?: string;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const [mounted, setMounted] = useState(defaultOpen);
  return (
    <div className={className}>
      <button
        type="button"
        aria-expanded={open}
        onClick={() => {
          setOpen((o) => !o);
          setMounted(true);
        }}
        className="-ml-1 inline-flex min-h-6 pointer-coarse:min-h-11 items-center gap-1 rounded-sm text-left text-sm text-text-secondary transition-colors hover:text-foreground"
      >
        <ChevronRight aria-hidden className={cn("size-3.5 shrink-0 transition-transform", open && "rotate-90")} />
        {label}
      </button>
      {mounted && (
        <div hidden={!open} className="mt-2">
          {children}
        </div>
      )}
    </div>
  );
}
